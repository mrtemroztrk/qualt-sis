import json
import re
from io import StringIO
from types import SimpleNamespace
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.core.management import CommandError, call_command
from django.test import TestCase
from rest_framework.test import APIClient

from assistant.app_guide import PAGES, TOPIC_HINTS, TOPICS, guide_text
from assistant.agent import DATA_FOR_ROLE, answer, build_model, clean_reply, route, run_agent, system_prompt
from assistant.evaluation import load_questions, tour_problem
from assistant.labels import TURKISH
from assistant.tools import NOT_ALLOWED, build_tools, schedule_text
from assistant.tours import TOURS
from assistant.views import MAX_AT_ONCE, slots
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
        self.assertEqual(data["advisor"], self.student.advisor.get_full_name() or self.student.advisor.email)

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
        cache.clear()  # request limits are counted there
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
        self.assertEqual(run_agent.call_args.kwargs, {"language": "tr"})

    @patch("assistant.agent.run_agent", return_value={"reply": "Hi!", "tour": None})
    def test_the_screen_language_reaches_the_agent(self, run_agent):
        self.client.post(CHAT, {"message": "Hi", "language": "en"}, format="json")
        self.assertEqual(run_agent.call_args.kwargs, {"language": "en"})
        response = self.client.post(CHAT, {"message": "Hi", "language": "de"}, format="json")
        self.assertEqual(response.status_code, 400)

    @patch("assistant.agent.run_agent", side_effect=ConnectionError("ollama down"))
    def test_model_errors_return_service_unavailable(self, _):
        with self.assertLogs("assistant.views", level="ERROR"):
            response = self.client.post(CHAT, {"message": "Selam"}, format="json")
        self.assertEqual(response.status_code, 503)

    @patch("assistant.agent.run_agent", return_value={"reply": "Hi", "tour": None})
    def test_one_user_cannot_flood_the_assistant(self, _):
        answers = [self.client.post(CHAT, {"message": "hi"}, format="json").status_code for _ in range(16)]
        self.assertEqual(answers, [200] * 15 + [429])

    @patch("assistant.agent.run_agent", return_value={"reply": "Hi", "tour": None})
    def test_a_full_assistant_answers_at_once_and_recovers(self, run_agent):
        for _ in range(MAX_AT_ONCE):
            slots.acquire()
        try:
            self.assertEqual(self.client.post(CHAT, {"message": "hi"}, format="json").status_code, 429)
            run_agent.assert_not_called()
        finally:
            for _ in range(MAX_AT_ONCE):
                slots.release()
        self.assertEqual(self.client.post(CHAT, {"message": "hi"}, format="json").status_code, 200)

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
        student_pages = guide_text("pages", "STUDENT", "en")
        admin_pages = guide_text("pages", "ADMIN", "en")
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
        self.assertIn("Role: INSTRUCTOR", system_prompt(self.advisor, "en"))
        with patch("assistant.agent.build_model"), patch("assistant.agent.create_agent") as create:
            create.return_value.invoke.return_value = {"messages": [SimpleNamespace(text="Hi.")]}
            answer(self.advisor, "Hi", language="en")
        prompt = create.call_args.kwargs["system_prompt"]
        self.assertIn("Advisor review", prompt)
        self.assertNotIn("Library management", prompt)

    def test_names_follow_the_screen_language(self):
        guide = tool(self.student, "get_app_guide").invoke({"topic": "registration"})
        self.assertIn("Danışmana gönder", guide)
        self.assertNotIn("Submit to advisor", guide)
        self.assertIn("Submit to advisor", guide_text("registration", "STUDENT", "en"))
        self.assertIn("Danışman onayı", guide_text("pages", "INSTRUCTOR"))

    def test_the_guide_leaves_out_other_roles_steps(self):
        student = guide_text("registration", "STUDENT", "en")
        advisor = guide_text("registration", "INSTRUCTOR", "en")
        self.assertIn("Submit to advisor", student)
        self.assertNotIn("Return for changes", student)
        self.assertIn("Return for changes", advisor)
        self.assertNotIn("Manage grades", guide_text("grades", "STUDENT", "en"))
        for topic in TOPICS:
            for role in ("STUDENT", "INSTRUCTOR", "HEAD", "ADMIN"):
                self.assertNotIn("@", guide_text(topic, role))

    def test_every_label_has_its_turkish_name(self):
        texts = [*TOPICS.values(), *(" ".join(page[:2] + page[3:]) for page in PAGES)]
        used = {label for text in texts for label in re.findall(r"\[([^\]]+)\]", text)}
        self.assertEqual(used, set(TURKISH))
        file = settings.BASE_DIR.parent / "frontend" / "src" / "i18n" / "tr.json"
        if not file.exists():
            self.skipTest("frontend is not next to the backend here")
        screen = json.loads(file.read_text(encoding="utf-8"))
        self.assertEqual(TURKISH, {label: screen.get(label) for label in TURKISH})


class ScheduleTextTests(TestCase):
    def test_each_class_is_one_plain_line(self):
        def slot(code, clash=(), retake=False):
            return {
                "start_time": "09:00:00", "end_time": "12:00:00", "room": "B-101", "instructor": "Elif Şahin",
                "course": {"code": code, "name": "Ders"}, "is_retake": retake, "conflicts_with": list(clash),
            }
        data = {
            "days": [{"weekday": 1, "slots": [slot("CSE 301", ["CSE 101"]), slot("CSE 101", ["CSE 301"], True)]}],
            "unscheduled": ["UNI 102"], "has_pending_changes": True,
        }
        lines = schedule_text(data).splitlines()
        self.assertEqual(
            lines[1], "- Pazartesi 09:00-12:00, CSE 301 Ders, B-101, Elif Şahin",
        )
        self.assertIn("tekrar dersi", lines[2])
        self.assertEqual(lines[3], "Not: saatleri çakışan dersler: CSE 101, CSE 301.")
        self.assertIn("UNI 102", lines[4])
        self.assertIn("Monday 09:00-12:00", schedule_text(data, "en"))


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
    """The guide topics and the tour come from a separate call limited to known choices."""

    def setUp(self):
        self.build_grading_world()

    def pick(self, user, answer, wants_steps=True, topic="library", second="none", data="none",
             message="Yapmak istiyorum"):
        with patch("assistant.agent.build_model") as build:
            model = build.return_value.model_copy.return_value
            model.with_structured_output.return_value.invoke.return_value = SimpleNamespace(
                wants_steps=wants_steps, tour=answer, topic=topic, second_topic=second, own_data=data, asks_own_data=data != "none",
            )
            self.topics, self.data, tour = route(user, message)
        return tour, model.with_structured_output.call_args.args[0]

    def test_a_tour_of_the_role_is_returned(self):
        tour, schema = self.pick(self.student, "course_registration", topic="registration")
        self.assertEqual(tour, "course_registration")
        allowed = schema.model_json_schema()["properties"]["tour"]["enum"]
        self.assertEqual(set(allowed), {"course_registration", "library_booking", "none"})

    def test_none_and_other_roles_tours_give_no_tour(self):
        for answer in ("none", "create_learning_outcome"):
            with self.subTest(answer=answer):
                self.assertIsNone(self.pick(self.student, answer)[0])

    def test_no_tour_unless_the_user_wants_steps(self):
        self.assertIsNone(self.pick(self.student, "library_booking", wants_steps=False)[0])

    def test_a_tour_must_fit_the_topic(self):
        self.assertEqual(self.pick(self.student, "library_booking", topic="library")[0], "library_booking")
        self.assertEqual(self.topics, ["library"])
        self.pick(self.student, "library_booking", topic="library", second="grades")
        self.assertEqual(self.topics, ["library"])
        self.assertIsNone(self.pick(self.student, "library_booking", topic="grades")[0])
        self.assertEqual(self.topics, ["library", "grades"])
        self.assertTrue({item["topic"] for item in TOURS.values()} <= set(TOPICS))

    def test_how_and_where_questions_get_the_guide(self):
        for message in ("Notlarımı nereden görebilirim?", "Şifremi unuttum, ne yapacağım?",
                        "Notumu düzeltmek için hangi butona basmalıyım?", "Where are my grades?"):
            self.pick(self.student, "none", topic="grades", data="grades", message=message)
            self.assertEqual((self.data, self.topics), (None, ["grades"]), message)

    def test_chinese_words_are_rewritten(self):
        with patch("assistant.agent.build_model") as build, patch("assistant.agent.create_agent") as create:
            create.return_value.invoke.return_value = {"messages": [SimpleNamespace(text="Bu 工具 iyi.")]}
            build.return_value.invoke.return_value = SimpleNamespace(text="Bu araç iyi.")
            self.assertEqual(answer(self.student, "Selam"), "Bu araç iyi.")

    def test_topics_are_known_and_not_repeated(self):
        self.pick(self.student, "none", topic="grades", second="grades")
        self.assertEqual(self.topics, ["grades"])
        self.pick(self.student, "none", topic="none")
        self.assertEqual(self.topics, [])
        self.assertEqual(set(TOPIC_HINTS), set(TOPICS))

    def test_the_guide_reaches_the_prompt(self):
        with patch("assistant.agent.build_model"), patch("assistant.agent.create_agent") as create:
            create.return_value.invoke.return_value = {"messages": [SimpleNamespace(text="Tamam.")]}
            answer(self.student, "Kaç saat?", topics=["library"])
        prompt = create.return_value.invoke.call_args.args[0]["messages"][-1].content
        self.assertIn("2 hours per day", prompt)
        self.assertIn("Kaç saat?", prompt)
        self.assertIn("Müsaitliği kontrol et", prompt)
        self.assertNotIn("get_app_guide", [item.name for item in create.call_args.kwargs["tools"]])

    def test_only_data_of_the_role_is_looked_up(self):
        self.pick(self.student, "none", data="schedule")
        self.assertEqual((self.data, self.topics), ("schedule", []))
        self.pick(self.advisor, "none", data="schedule")
        self.assertIsNone(self.data)
        for role, choices in DATA_FOR_ROLE.items():
            names = {item.name for item in build_tools(self.student)}
            self.assertTrue(set(choices.values()) <= names, role)

    def test_own_data_reaches_the_prompt(self):
        with patch("assistant.agent.build_model"), patch("assistant.agent.create_agent") as create:
            create.return_value.invoke.return_value = {"messages": [SimpleNamespace(text="Tamam.")]}
            answer(self.student, "Hangi bölümdeyim?", data="profile")
        self.assertIn(self.student.email, create.return_value.invoke.call_args.args[0]["messages"][-1].content)

    def test_a_failed_choice_still_answers(self):
        with patch("assistant.agent.answer", return_value="Cevap."), \
                patch("assistant.agent.route", side_effect=ValueError("not JSON")), \
                self.assertLogs("assistant.agent", level="WARNING"):
            self.assertEqual(run_agent(self.student, "Selam"), {"reply": "Cevap.", "tour": None})

    def test_answers_have_a_length_limit(self):
        self.assertEqual(build_model().num_predict, 700)

    def test_a_stuck_model_is_not_asked_twice(self):
        with patch("assistant.agent.answer") as answer_mock, \
                patch("assistant.agent.route", side_effect=TimeoutError("stuck")), \
                self.assertRaises(TimeoutError):
            run_agent(self.student, "Selam")
        answer_mock.assert_not_called()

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

    def test_marked_elements_exist_in_the_pages(self):
        """A tour step pointing at mark('x') needs an element marked tour="x" on a page."""
        if not self.FILE.exists():
            self.skipTest("frontend is not next to the backend here")
        wanted = set(re.findall(r"mark\('([\w-]+)'\)", self.FILE.read_text(encoding="utf-8")))
        pages = "\n".join(
            path.read_text(encoding="utf-8")
            for path in self.FILE.parent.parent.rglob("*.jsx") if path.parent != self.FILE.parent
        )
        marked = set(re.findall(r"""tour=(?:"|\{[^}"]*')([\w-]+)""", pages))
        # Tabs mark themselves as tab-<id>.
        marked |= {f"tab-{tab}" for tab in re.findall(r"\['(\w+)', t\(", pages)}
        self.assertTrue(wanted)
        self.assertEqual(wanted - marked, set())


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
