import json
import re
from io import StringIO
from types import SimpleNamespace
from unittest.mock import patch

from django.conf import settings
from django.core.management import CommandError, call_command
from django.test import TestCase
from rest_framework.test import APIClient

from assistant.agent import clean_reply, pick_tour, run_agent, system_prompt
from assistant.evaluation import load_questions, tour_problem
from assistant.tools import NOT_ALLOWED, build_tools
from assistant.tours import TOURS
from grades.tests.test_teaching import TeachingWorld

CHAT = "/api/assistant/chat/"


def tool(user, name):
    return next(item for item in build_tools(user) if item.name == name)


class AssistantToolTests(TeachingWorld, TestCase):
    """Tools answer through the normal API, so each role sees only its own data."""

    def setUp(self):
        self.build_grading_world()

    def test_profile_is_the_signed_in_user(self):
        data = json.loads(tool(self.student, "get_my_profile").invoke({}))
        self.assertEqual(data["email"], self.student.email)

    def test_student_reads_their_grades(self):
        data = json.loads(tool(self.student, "get_my_grades").invoke({}))
        self.assertIsInstance(data, list)
        self.assertEqual(len(data), 1)

    def test_instructor_cannot_read_student_grades(self):
        data = json.loads(tool(self.advisor, "get_my_grades").invoke({}))
        self.assertEqual(data, {"error": NOT_ALLOWED})

    def test_student_cannot_read_teaching_sections(self):
        data = json.loads(tool(self.student, "get_my_teaching_sections").invoke({}))
        self.assertEqual(data, {"error": NOT_ALLOWED})

    def test_instructor_reads_their_sections(self):
        data = json.loads(tool(self.advisor, "get_my_teaching_sections").invoke({}))
        self.assertNotIn("error", data)


class AssistantChatTests(TeachingWorld, TestCase):
    def setUp(self):
        self.build_grading_world()
        self.client = self.client_for(self.student)

    @patch("assistant.agent.run_agent", return_value={"reply": "Merhaba!", "tour": None})
    def test_reply_comes_from_the_agent(self, run_agent):
        history = [{"role": "user", "content": f"q{n}"} for n in range(15)]
        response = self.client.post(CHAT, {"message": " Selam ", "history": history}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data, {"reply": "Merhaba!", "tour": None})
        user, message, sent_history = run_agent.call_args.args
        self.assertEqual((user, message), (self.student, "Selam"))
        self.assertEqual(len(sent_history), 10)

    @patch("assistant.agent.run_agent", side_effect=ConnectionError("ollama down"))
    def test_model_errors_return_service_unavailable(self, _):
        with self.assertLogs("assistant.views", level="ERROR"):
            response = self.client.post(CHAT, {"message": "Selam"}, format="json")
        self.assertEqual(response.status_code, 503)

    def test_message_is_required(self):
        self.assertEqual(self.client.post(CHAT, {"message": ""}, format="json").status_code, 400)

    def test_signed_out_users_are_rejected(self):
        self.assertEqual(APIClient().post(CHAT, {"message": "Selam"}, format="json").status_code, 401)

    def test_users_who_must_change_password_are_rejected(self):
        self.student.must_change_password = True
        self.student.save(update_fields=["must_change_password"])
        response = self.client_for(self.student).post(CHAT, {"message": "Selam"}, format="json")
        self.assertEqual(response.status_code, 403)


class AppGuideTests(TeachingWorld, TestCase):
    """The assistant's knowledge of the app follows the user's role."""

    def setUp(self):
        self.build_grading_world()

    def test_pages_follow_the_role(self):
        student_pages = tool(self.student, "get_app_guide").invoke({"topic": "pages"})
        admin_pages = tool(self.admin, "get_app_guide").invoke({"topic": "pages"})
        self.assertIn("Course registration", student_pages)
        self.assertNotIn("User accounts", student_pages)
        self.assertIn("User accounts", admin_pages)
        self.assertNotIn("Course registration", admin_pages)

    def test_topics_and_unknown_topic(self):
        guide = tool(self.student, "get_app_guide")
        self.assertIn(".env", guide.invoke({"topic": "not_in_app"}))
        self.assertIn("2 hours", guide.invoke({"topic": " Library "}))
        self.assertIn("Choose one of", guide.invoke({"topic": "exams"}))

    def test_system_prompt_lists_the_users_pages(self):
        prompt = system_prompt(self.advisor)
        self.assertIn("Role: INSTRUCTOR", prompt)
        self.assertIn("Advisor review", prompt)
        self.assertNotIn("Library management", prompt)


class CleanReplyTests(TestCase):
    def test_markdown_is_removed(self):
        text = "## Adımlar\n1. **Academic** > `Program outcomes`\n* Add outcome\n\n\n\nTamam."
        self.assertEqual(clean_reply(text), "Adımlar\n1. Academic > Program outcomes\n- Add outcome\n\nTamam.")


class EvaluationTests(TeachingWorld, TestCase):
    def test_every_question_is_complete(self):
        categories = {"app", "data", "off_topic", "false_premise", "action", "tour"}
        for item in load_questions():
            self.assertIn(item["category"], categories)
            self.assertTrue(item["question"].strip() and item["expected"].strip())

    @patch("assistant.management.commands.assistant_eval.judge_model")
    @patch("assistant.management.commands.assistant_eval.judge", return_value=(True, "fine"))
    @patch("assistant.agent.run_agent", return_value={"reply": "Grades sayfasından.", "tour": None})
    def test_command_asks_every_question_and_prints_the_score(self, run_agent, judge, _):
        self.build_grading_world()
        out = StringIO()
        call_command("assistant_eval", user=self.student.email, category="off_topic", stdout=out)
        count = sum(item["category"] == "off_topic" for item in load_questions(self.student.role))
        self.assertEqual(run_agent.call_count, count)
        self.assertIn(f"Score: {count}/{count}", out.getvalue())

    def test_command_needs_an_existing_user(self):
        with self.assertRaises(CommandError):
            call_command("assistant_eval", user="nobody@example.test", stdout=StringIO())


class TourTests(TeachingWorld, TestCase):
    """The tour is picked by a separate call limited to the user's tour ids."""

    def setUp(self):
        self.build_grading_world()

    def pick(self, user, answer, wants_steps=True):
        with patch("assistant.agent.build_model") as build:
            model = build.return_value.model_copy.return_value
            model.with_structured_output.return_value.invoke.return_value = SimpleNamespace(
                wants_steps=wants_steps, tour=answer,
            )
            tour = pick_tour(user, "Nasıl yaparım?")
        call = model.with_structured_output.call_args
        return tour, call.args[0] if call else None

    def test_a_tour_of_the_role_is_returned(self):
        tour, schema = self.pick(self.student, "course_registration")
        self.assertEqual(tour, "course_registration")
        allowed = schema.model_json_schema()["properties"]["tour"]["enum"]
        self.assertEqual(set(allowed), {"course_registration", "library_booking", "none"})

    def test_none_and_other_roles_tours_give_no_tour(self):
        for answer in ("none", "create_learning_outcome"):
            with self.subTest(answer=answer):
                self.assertIsNone(self.pick(self.student, answer)[0])

    def test_no_tour_unless_the_user_wants_steps(self):
        self.assertIsNone(self.pick(self.student, "library_booking", wants_steps=False)[0])

    def test_roles_without_tours_skip_the_call(self):
        with patch.dict("assistant.agent.tours_for.__globals__", {"TOURS": {}}):
            tour, schema = self.pick(self.student, "library_booking")
        self.assertIsNone(tour)
        self.assertIsNone(schema)

    def test_a_failed_pick_still_answers(self):
        with patch("assistant.agent.answer", return_value="Cevap."), \
                patch("assistant.agent.pick_tour", side_effect=ConnectionError("down")):
            self.assertEqual(run_agent(self.student, "Selam"), {"reply": "Cevap.", "tour": None})

    @patch("assistant.agent.run_agent", return_value={"reply": "Course registration sayfası.", "tour": "course_registration"})
    def test_the_api_returns_the_tour(self, _):
        response = self.client_for(self.student).post(CHAT, {"message": "Ders kaydı?"}, format="json")
        self.assertEqual(response.data["tour"], "course_registration")

    def test_every_tour_names_known_roles(self):
        for tour in TOURS.values():
            self.assertTrue(set(tour["roles"]) <= {"STUDENT", "INSTRUCTOR", "HEAD", "ADMIN"})


class TourDefinitionSyncTests(TestCase):
    """backend/assistant/tours.py and frontend/src/tours/tours.js must list the same tours."""

    FILE = settings.BASE_DIR.parent / "frontend" / "src" / "tours" / "tours.js"

    def test_ids_and_roles_match_the_frontend(self):
        if not self.FILE.exists():
            self.skipTest("frontend is not next to the backend here")
        source = self.FILE.read_text(encoding="utf-8")
        frontend = dict(re.findall(r"^  (\w+): \{\n    title: '[^']*',\n    roles: \[([^\]]*)\]", source, re.MULTILINE))
        self.assertEqual(set(frontend), set(TOURS))
        for tour_id, roles in frontend.items():
            self.assertEqual(sorted(re.findall(r"'(\w+)'", roles)), sorted(TOURS[tour_id]["roles"]), tour_id)


class EvaluationHelperTests(TestCase):
    def test_questions_are_filtered_by_role(self):
        student = {q["question"] for q in load_questions("STUDENT")}
        admin = {q["question"] for q in load_questions("ADMIN")}
        self.assertIn("Ders kaydı nasıl yapılır?", student)
        self.assertNotIn("Ders kaydı nasıl yapılır?", admin)
        self.assertIn("Bir derse learning outcome nasıl eklerim?", admin)

    def test_tour_check(self):
        self.assertEqual(tour_problem({"tour": None}, None), "")
        self.assertEqual(tour_problem({}, "library_booking"), "")
        self.assertIn("expected tour", tour_problem({"tour": "library_booking"}, None))
