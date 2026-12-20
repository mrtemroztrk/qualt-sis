from datetime import timedelta

from django.test import TestCase

from learning_outcomes.tests.base import ScoreWorld
from automations.quality.academic_checks.services import checks
from automations.models import Exam, Notification
from automations.notifications.inbox.services import reminders

API = "/api/automations/"


class ExamTests(ScoreWorld, TestCase):
    def setUp(self):
        self.build_score_world()
        self.part = self.grading_component()
        self.path = f"{API}exams/{self.part.pk}/"
        self.teacher = self.client_for(self.advisor)
        self.start = self.now + timedelta(days=2)
        self.payload = {"starts_at": self.start.isoformat(), "minutes": 90}

    def test_preview_distinct_students_and_exclusive_end(self):
        other = self.make_section(self.course("CSE 455"), instructor=self.other_instructor)
        self.enroll(self.student, other)
        for name in ["Quiz", "Lab"]:
            part = self.grading_component(name, section=other)
            Exam.objects.create(component=part, starts_at=self.start + timedelta(minutes=89))
        preview = self.teacher.post(self.path, self.payload, format="json")
        self.assertEqual(preview.data, {"students": 1, "instructor_busy": False})
        self.assertFalse(Exam.objects.filter(component=self.part).exists())
        self.assertEqual(self.teacher.put(self.path, self.payload, format="json").status_code, 409)
        self.assertEqual(self.teacher.put(self.path, dict(self.payload, minutes=89), format="json").status_code, 204)
        self.assertEqual(self.teacher.put(self.path, dict(self.payload, allow_conflicts=True), format="json").status_code, 204)
        calendar = self.client_for(self.other_student).get(API + "calendar/").data
        self.assertEqual(len(calendar), 1)
        self.assertFalse(calendar[0]["overlap"])
        self.assertTrue(all(row["overlap"] for row in self.client_for(self.student).get(API + "calendar/").data))

    def test_teacher_collision_without_shared_students(self):
        other = self.make_section(self.course("CSE 405"))
        part = self.grading_component(section=other)
        Exam.objects.create(component=part, starts_at=self.start - timedelta(minutes=45))
        self.assertEqual(self.teacher.post(self.path, self.payload, format="json").data,
                         {"students": 0, "instructor_busy": True})
        for user, code in [(self.student, 403), (self.other_instructor, 404), (self.admin, 403)]:
            self.assertEqual(self.client_for(user).post(self.path, self.payload, format="json").status_code, code)
        for minutes in [0, 361]:
            self.assertEqual(self.teacher.put(self.path, dict(self.payload, minutes=minutes), format="json").status_code, 400)

    def test_change_and_cancel_notify_only_approved_students(self):
        self.teacher.put(self.path, self.payload, format="json")
        self.other_student.registrations.update(approved_items=[])
        for _ in range(2):
            self.teacher.put(self.path, dict(self.payload, minutes=70), format="json")
        self.assertEqual(Notification.objects.get().recipient, self.student)
        self.teacher.delete(self.path)
        self.assertEqual(Notification.objects.count(), 2)
        self.assertFalse(Exam.objects.exists())

    def test_remind_both_sides_but_only_flag_missing_grades_after_the_exam(self):
        def has_missing():
            return any("missing grade" in issue for issue in checks(self.section))

        self.assertFalse(has_missing())
        self.teacher.put(self.path, self.payload, format="json")
        self.move_clock(self.start - timedelta(hours=24))
        reminders()
        reminders()
        self.assertEqual(Notification.objects.filter(recipient=self.advisor, event__startswith="teaching-exam:").count(), 1)
        self.assertEqual(Notification.objects.filter(event__startswith="exam:").count(), 2)
        notices = self.teacher.get(API + "inbox/").data
        self.assertEqual(notices[0]["category"], "teaching-exam")
        self.assertNotIn("event", notices[0])
        self.assertFalse(has_missing())
        self.move_clock(self.start + timedelta(minutes=89))
        self.assertFalse(has_missing())
        self.move_clock(self.start + timedelta(minutes=90))
        self.assertTrue(has_missing())

    def test_private_calendar_escapes_and_folds_text(self):
        self.part.name = "Çalışma, 1;\n" + "Ö" * 60
        self.part.save()
        self.teacher.put(self.path, self.payload, format="json")
        path = API + "calendar/download/"
        for user in (self.student, self.advisor):
            response = self.client_for(user).get(path)
            self.assertEqual(response.status_code, 200)
            self.assertTrue(all(len(line) <= 75 for line in response.content.split(b"\r\n")))
            text = response.content.decode().replace("\r\n ", "")
            self.assertIn("DTSTART:20260912T100000Z", text)
            self.assertIn("DTEND:20260912T113000Z", text)
            self.assertIn("Çalışma\\, 1\\;\\n", text)
        self.assertNotIn(b"VEVENT", self.client_for(self.other_instructor).get(path).content)
        self.assertEqual(self.client_for(self.admin).get(path).status_code, 403)
