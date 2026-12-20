from datetime import timedelta

from django.test import TestCase
from automations.models import Exam, Notification, StudyBlock
from learning_outcomes.tests.base import ScoreWorld
from library_reservations.models import Reservation, StudyRoom
from .services import HOUR, remind

URL = "/api/automations/study/"


class StudyTests(ScoreWorld, TestCase):
    def setUp(self):
        self.build_score_world()
        self.build_pdf_example()
        self.term.teaching_start = self.now.date()
        self.term.teaching_end = self.now.date() + timedelta(days=20)
        self.term.save()
        self.exam = Exam.objects.create(component=self.midterm, starts_at=self.now + timedelta(days=2))
        self.api = self.client_for(self.student)
        self.room = StudyRoom.objects.create(name="Studio")

    def test_suggestions_are_private_and_rechecked_on_accept(self):
        self.assertEqual(self.client_for(self.head).get(URL).status_code, 403)
        self.assertEqual(self.api.post(URL + "demo/").status_code, 404)
        proposal = self.api.get(URL).data["proposals"][0]
        choice = {"exam": self.exam.pk, "start": proposal["options"][0]}
        self.assertFalse(StudyBlock.objects.exists())
        Reservation.objects.create(room=self.room, student=self.student, starts_at=choice["start"])
        self.assertEqual(self.api.post(URL, choice, format="json").status_code, 400)
        choice["start"] = proposal["options"][1]
        self.assertEqual(self.api.post(URL, choice, format="json").status_code, 204)
        self.assertEqual(self.api.post(URL, choice, format="json").status_code, 400)
        self.assertFalse(self.api.get(URL).data["proposals"])
        block = StudyBlock.objects.get()
        self.assertEqual(self.client_for(self.other_student).delete(f"{URL}{block.pk}/").status_code, 404)
        remind(block.starts_at - HOUR / 2)
        remind(block.starts_at - HOUR / 2)
        self.assertEqual(Notification.objects.filter(event__startswith="study:").count(), 1)
        Reservation.objects.create(room=self.room, student=self.student, starts_at=block.starts_at)
        result = self.api.get(URL).data
        self.assertTrue(result["blocks"][0]["conflict"])
        self.assertEqual(result["proposals"][0]["replace"], block.pk)
        self.assertEqual(self.api.delete(f"{URL}{block.pk}/").status_code, 204)

    def test_removed_course_drops_from_agenda_and_reminders(self):
        option = self.api.get(URL).data["proposals"][0]["options"][0]
        self.api.post(URL, {"exam": self.exam.pk, "start": option}, format="json")
        self.assertTrue(self.api.get(URL).data["blocks"])
        self.student.registrations.update(approved_items=[])
        self.assertEqual(self.api.get(URL).data["blocks"], [])
        digest = self.api.get("/api/automations/digest/?range=next").data
        self.assertNotIn("study", [event["tool"] for event in digest["items"]])
        remind(option - HOUR / 2)
        self.assertFalse(Notification.objects.filter(event__startswith="study:").exists())

    def test_undated_class_still_blocks_time_and_two_hours_fill_the_day(self):
        monday = self.now + timedelta(days=4, hours=-5)  # 08:00 in Istanbul
        self.move_clock(monday)
        self.term.teaching_start = self.term.teaching_end = None
        self.term.save()
        self.exam.starts_at = monday + timedelta(days=2)
        self.exam.save()
        options = self.api.get(URL).data["proposals"][0]["options"]
        self.assertEqual(options[0].hour, 12)  # class from 09:00 to 12:00
        for index in range(2):
            component = self.grading_component(f"Quiz {index}")
            exam = Exam.objects.create(component=component, starts_at=self.exam.starts_at)
            StudyBlock.objects.create(student=self.student, exam=exam, starts_at=options[index], topic="Quiz")
        later = self.api.get(URL).data["proposals"][0]["options"]
        self.assertEqual(later[0].date(), monday.date() + timedelta(days=1))

    def test_hours_and_skip(self):
        self.assertEqual(self.api.put(URL, {"start_hour": 18, "end_hour": 13}).status_code, 400)
        self.assertEqual(self.api.put(URL, {"start_hour": 15, "end_hour": 16}).status_code, 204)
        row = self.api.get(URL).data["proposals"][0]
        self.assertEqual(len(row["options"]), 1)
        self.assertEqual(row["options"][0].hour, 15)
        self.api.post(URL, {"exam": self.exam.pk, "start": row["options"][0], "skip": True}, format="json")
        self.assertFalse(self.api.get(URL).data["blocks"])
        self.assertNotEqual(self.api.get(URL).data["proposals"][0]["options"], row["options"])

    def test_schedule_downloads_and_rolling_window(self):
        self.student.registrations.update(last_approved_at=self.now)
        path = "/api/registration/schedule/"
        suffix = f"/?term={self.term.pk}"
        calendar = self.api.get(path + "calendar" + suffix)
        self.assertContains(calendar, "RRULE:FREQ=WEEKLY;COUNT=3")
        self.assertIn(b"060000Z", calendar.content)
        self.assertTrue(self.api.get(path + "pdf" + suffix + "&lang=tr").content.startswith(b"%PDF"))
        self.assertEqual(self.client_for(self.advisor).get(path + "pdf" + suffix).status_code, 403)
        data = self.api.get("/api/automations/digest/?range=next").data
        self.assertIn("schedule", [i["tool"] for i in data["items"]])
        self.term.teaching_start = self.term.teaching_end = None
        self.term.save()
        self.assertEqual(self.api.get(path + "calendar" + suffix).status_code, 400)
        self.assertEqual(self.api.get(path + "calendar" + suffix + "&start=2026-09-12&end=2026-09-18").status_code, 200)
