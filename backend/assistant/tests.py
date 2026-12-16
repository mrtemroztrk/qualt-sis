import json
from io import StringIO
from unittest.mock import patch

from django.core.management import CommandError, call_command
from django.test import TestCase
from rest_framework.test import APIClient

from assistant.agent import clean_reply, system_prompt
from assistant.evaluation import load_questions
from assistant.tools import NOT_ALLOWED, build_tools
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

    @patch("assistant.agent.run_agent", return_value="Merhaba!")
    def test_reply_comes_from_the_agent(self, run_agent):
        history = [{"role": "user", "content": f"q{n}"} for n in range(15)]
        response = self.client.post(CHAT, {"message": " Selam ", "history": history}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data, {"reply": "Merhaba!"})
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
        categories = {"app", "data", "off_topic", "false_premise", "action"}
        for item in load_questions():
            self.assertIn(item["category"], categories)
            self.assertTrue(item["question"].strip() and item["expected"].strip())

    @patch("assistant.management.commands.assistant_eval.judge_model")
    @patch("assistant.management.commands.assistant_eval.judge", return_value=(True, "fine"))
    @patch("assistant.agent.run_agent", return_value="Grades sayfasından.")
    def test_command_asks_every_question_and_prints_the_score(self, run_agent, judge, _):
        self.build_grading_world()
        out = StringIO()
        call_command("assistant_eval", user=self.student.email, category="off_topic", stdout=out)
        count = sum(item["category"] == "off_topic" for item in load_questions())
        self.assertEqual(run_agent.call_count, count)
        self.assertIn(f"Score: {count}/{count}", out.getvalue())

    def test_command_needs_an_existing_user(self):
        with self.assertRaises(CommandError):
            call_command("assistant_eval", user="nobody@example.test", stdout=StringIO())
