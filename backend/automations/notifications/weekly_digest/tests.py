from datetime import timedelta

from django.test import TestCase

from automations.models import Exam, Notification, WaitEntry
from learning_outcomes.tests.base import ScoreWorld
from library_reservations.models import Reservation, StudyRoom
from .services import deliver, week

URL = "/api/automations/digest/"


class DigestTests(ScoreWorld, TestCase):
    def setUp(self):
        self.build_score_world()
        self.build_pdf_example()

    def test_istanbul_week_and_deduplication(self):
        monday, end = week(self.now)
        self.assertEqual(monday.weekday(), 0)
        self.assertEqual(monday.utcoffset(), timedelta(hours=3))
        Exam.objects.create(component=self.project, starts_at=end)
        Exam.objects.create(component=self.midterm, starts_at=end - timedelta(minutes=1))
        Reservation.objects.create(student=self.student, room=StudyRoom.objects.create(name="Room 2"),
                                   starts_at=self.now + timedelta(hours=2))
        other = self.make_section(self.course("CSE 302"))
        WaitEntry.objects.create(student=self.student, section=other, expires_at=self.now + timedelta(minutes=45))
        data = self.client_for(self.student).get(URL).data
        self.assertEqual([i["tool"] for i in data["items"]], ["queue", "library", "calendar"])
        self.assertEqual(len(self.client_for(self.other_student).get(URL).data["items"]), 1)
        self.assertEqual(self.client_for(self.admin).get(URL).status_code, 403)
        deliver()
        deliver()
        self.assertEqual(Notification.objects.filter(recipient=self.student).count(), 1)
        self.assertEqual(Notification.objects.filter(recipient=self.other_instructor).count(), 0)

    def test_advisor_count_is_private(self):
        self.student.registrations.update(status="SUBMITTED", submitted_at=self.now)
        self.assertEqual(self.client_for(self.advisor).get(URL).data["pending"], 1)
        self.assertEqual(self.client_for(self.other_instructor).get(URL).data["pending"], 0)
        self.assertEqual(self.client_for(self.other_student).get(URL).data["pending"], 0)
