from datetime import timedelta
from io import BytesIO

from django.core.management import call_command
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from openpyxl import load_workbook
from pypdf import PdfReader
from reportlab.pdfgen.canvas import Canvas

from assistant.tools import build_tools, NOT_ALLOWED
from learning_outcomes.tests.base import ScoreWorld
from library_reservations.models import Reservation, StudyRoom
from student_feedback.models import Feedback, SharingRequest
from automations.models import Notification, Progress, Report, Week
from automations.academic.early_warning.services import monitor
from automations.notifications.inbox.services import reminders
from automations.teaching.syllabus_import.services import preview

API = "/api/automations/"


class AcademicTests(ScoreWorld, TestCase):
    def setUp(self):
        self.build_score_world()
        self.build_pdf_example()
        self.path = f"{API}sections/{self.section.pk}/"

    def test_monitor_recovery_and_private_advisor_scope(self):
        monitor()
        self.assertEqual(Progress.objects.get(student=self.student, outcome=self.po2).status, "on_track")
        self.assertEqual(Progress.objects.get(student=self.other_student, outcome=self.po2).status, "insufficient")
        self.student.grades.update(score=25)
        monitor()
        monitor()
        row = Progress.objects.get(student=self.student, outcome=self.po2)
        self.assertEqual((row.previous, row.status), (82.86, "risk"))
        self.assertEqual(Notification.objects.filter(recipient=self.student).count(), 2)
        for user, count in [(self.advisor, 4), (self.student, 2), (self.other_head, 0), (self.other_instructor, 0)]:
            data = self.client_for(user).get(API + "progress/").data
            self.assertEqual(len(data), count)
        self.student.grades.update(score=90)
        monitor()
        row.refresh_from_db()
        self.assertEqual((row.previous, row.status), (25, "on_track"))

    def test_one_grade_contributing_twice_is_not_two_measurements(self):
        self.project.published_at = None
        self.project.save()
        monitor()
        self.assertEqual(Progress.objects.get(student=self.student, outcome=self.po1).status, "insufficient")

    def test_withdrawn_grades_are_hidden_between_reviews(self):
        monitor()
        client = self.client_for(self.student)
        rows = client.get(API + "progress/").data
        self.assertEqual(len(rows), 2)
        self.assertEqual(len({p["id"] for p in rows[0]["evidence"]}), 2)
        self.project.published_at = None
        self.project.save()
        self.assertEqual(client.get(API + "progress/").data, [])
        monitor()
        rows = client.get(API + "progress/").data
        self.assertEqual(len(rows), 2)
        for row in rows:
            self.assertIsNone(row["previous"])
            self.assertEqual({p["id"] for p in row["evidence"]}, {self.midterm.pk})
        self.student.registrations.update(approved_items=[])
        self.assertEqual(client.get(API + "progress/").data, [])

    def test_reminders_only_reach_the_owner_once_in_the_time_window(self):
        room = StudyRoom.objects.create(name="R2", location="Library")
        Reservation.objects.create(student=self.student, room=room, starts_at=self.now + timedelta(hours=1))
        feedback = Feedback.objects.create(student=self.student, instructor=self.advisor, department=self.cse,
                                           audience="INSTRUCTOR", title="Pace", body="Slow down")
        sharing = SharingRequest.objects.create(feedback=feedback, instructor=self.advisor)
        SharingRequest.objects.filter(pk=sharing.pk).update(created_at=self.now - timedelta(hours=23, minutes=30))
        reminders()
        notices = Notification.objects.filter(recipient=self.student)
        self.assertFalse(notices.exists())  # Already approved.
        self.other_student.registrations.update(status="DRAFT")
        self.move_clock(self.now + timedelta(minutes=30))
        reminders()
        reminders()
        self.assertCountEqual([n.event.split(":")[0] for n in notices], ["room", "consent"])
        self.assertTrue(Notification.objects.get(recipient=self.other_student).event.startswith("registration:"))

    def test_policy_boundaries(self):
        values = {"department": self.cse.pk, "risk": 60, "target": 85, "minimum": 3}
        for user, expected in [(self.student, 403), (self.other_head, 404), (self.head, 200)]:
            self.assertEqual(self.client_for(user).put(API + "policies/", values, format="json").status_code, expected)
        invalid = dict(values, risk=90)
        self.assertEqual(self.client_for(self.head).put(API + "policies/", invalid, format="json").status_code, 400)

    def test_assistant_reuses_the_students_own_progress(self):
        monitor()
        def progress(user):
            tool = next(tool for tool in build_tools(user) if tool.name == "get_my_progress")
            return tool.invoke({})

        self.assertIn("82.86", progress(self.student))
        self.assertNotIn("82.86", progress(self.other_student))
        self.assertIn(NOT_ALLOWED, progress(self.advisor))

    def test_reports_download_and_health(self):
        for user in (self.student, self.other_head, self.other_instructor):
            self.assertEqual(self.client_for(user).get(self.path + "report/pdf/").status_code, 404)
        api = self.client_for(self.head)
        data = api.get(self.path).data["report"]
        self.assertEqual(data["outcomes"][0]["average"], 86)
        self.assertEqual(data["outcomes"][0]["rate"], 100)
        self.assertEqual(data["roster"], 2)
        self.assertTrue(any("missing" in issue for issue in data["issues"]))
        pdf = PdfReader(BytesIO(api.get(self.path + "report/pdf/").content))
        self.assertIn("LO1", pdf.pages[0].extract_text())
        sheet = load_workbook(BytesIO(api.get(self.path + "report/xlsx/").content)).active
        self.assertEqual(sheet["D5"].value, 86)

    def test_cycle_and_reminders_are_idempotent(self):
        url = f"{API}exams/{self.midterm.pk}/"
        fields = {"starts_at": (self.now + timedelta(hours=5)).isoformat()}
        self.assertEqual(self.client_for(self.student).put(url, fields, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.advisor).put(url, fields, format="json").status_code, 204)
        call_command("run_automations")
        total = Notification.objects.count()
        self.assertTrue(Report.objects.filter(section=self.section).exists())
        call_command("run_automations")
        self.assertEqual(Notification.objects.count(), total)
        self.assertEqual(Notification.objects.filter(recipient=self.student, event__startswith="exam:").count(), 1)
        self.client_for(self.student).post(API + "inbox/")
        self.assertFalse(Notification.objects.filter(recipient=self.student, read=False).exists())
        self.assertTrue(Notification.objects.filter(recipient=self.advisor, read=False).exists())

    def test_preview_pdf_and_atomic_apply(self):
        stream = BytesIO()
        pdf = Canvas(stream)
        for index, line in enumerate(["LO3: Engineering knowledge", "Week 1: Testing", "Final 100%"]):
            pdf.drawString(45, 700 - index * 30, line)
        pdf.save()
        upload = SimpleUploadedFile("course.pdf", stream.getvalue(), content_type="application/pdf")
        client = self.client_for(self.advisor)
        draft = client.post(self.path + "syllabus/preview/", {"file": upload}).data
        self.assertEqual(draft["outcomes"][0]["program"], self.po1.pk)
        self.assertEqual(draft["components"][0]["kind"], "FINAL")
        self.assertFalse(Week.objects.exists())
        url = self.path + "syllabus/apply/"
        self.assertEqual(client.post(url, draft, format="json").status_code, 403)
        draft["components"] = []
        draft["weeks"] *= 2
        head = self.client_for(self.head)
        self.assertEqual(head.post(url, draft, format="json").status_code, 400)
        self.assertFalse(self.cse301.learning_outcomes.filter(code="LO3").exists())
        draft["weeks"].pop()
        self.assertEqual(head.post(url, draft, format="json").status_code, 200)
        self.assertEqual(self.client_for(self.student).get(self.path).data["weeks"][0]["topic"], "Testing")
        self.assertEqual(self.cse301.learning_outcomes.get(code="LO3").program_links.get().program_outcome, self.po1)

    def test_instructor_imports_only_into_own_section(self):
        new_section = self.make_section(self.cse301, number=2)
        draft = preview("Vize %40\nFinal 60%\nHafta 1: Introduction", new_section)
        url = f"{API}sections/{new_section.pk}/syllabus/apply/"
        self.assertEqual(self.client_for(self.other_instructor).post(url, draft, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.advisor).post(url, draft, format="json").status_code, 200)
        self.assertEqual(new_section.grading_components.count(), 2)
