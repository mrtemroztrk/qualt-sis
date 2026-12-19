from datetime import timedelta

from django.test import TestCase

from automations.planning.registration_tracker.services import follow_up
from automations.models import Notification
from course_registration.services import add_section, decide_registration, submit_registration
from course_registration.tests.base import CourseWorld

URL = "/api/automations/advising/"


class AdvisingTests(CourseWorld, TestCase):
    def setUp(self):
        self.build_world()
        self.form = add_section(self.student.pk, self.section.pk)

    def test_only_the_current_advisor_gets_pending_and_urgent_alerts(self):
        submit_registration(self.student.pk, self.form.pk)
        follow_up()
        follow_up()
        self.assertEqual(Notification.objects.get().recipient, self.advisor)
        self.assertEqual(self.client_for(self.other_instructor).get(URL).data, [])
        self.assertEqual(self.client_for(self.other_student).get(URL).data, [])
        self.assertEqual(self.client_for(self.admin).get(URL).status_code, 403)
        self.assertFalse(self.client_for(self.advisor).get(URL).data[0]["urgent"])
        self.student.advisor = self.other_instructor
        self.student.save()
        self.move_clock(self.now + timedelta(hours=24))
        follow_up()
        follow_up()
        self.assertEqual(self.client_for(self.advisor).get(URL).data, [])
        self.assertTrue(self.client_for(self.other_instructor).get(URL).data[0]["urgent"])
        self.assertEqual(Notification.objects.filter(recipient=self.other_instructor).count(), 1)
        self.move_clock(self.term.registration_end)
        self.assertEqual(self.client_for(self.other_instructor).get(URL).data[0]["deadline"], self.term.registration_end)
        decide_registration(self.other_instructor, self.form.pk, True)
        follow_up()
        self.assertTrue(Notification.objects.filter(recipient=self.student).exists())

    def test_return_resubmit_and_decision(self):
        self.assertEqual(self.client_for(self.student).get(URL).data[0]["status"], "DRAFT")
        submit_registration(self.student.pk, self.form.pk)
        decide_registration(self.advisor, self.form.pk, False, "Review your selection.")
        follow_up()
        self.assertEqual(self.client_for(self.student).get(URL).data[0]["note"], "Review your selection.")
        self.assertEqual(self.client_for(self.advisor).get(URL).data, [])
        self.move_clock(self.now + timedelta(hours=1))
        submit_registration(self.student.pk, self.form.pk)
        self.assertEqual(self.client_for(self.student).get(URL).data[0]["note"], "")
        decide_registration(self.advisor, self.form.pk, True)
        follow_up()
        follow_up()
        self.assertEqual(Notification.objects.filter(recipient=self.student).count(), 2)
        self.move_clock(self.term.registration_end)
        self.assertEqual(self.client_for(self.student).get(URL).data, [])
        self.move_clock(self.term.add_drop_start)
        follow_up()
        self.assertEqual(Notification.objects.count(), 2)
        self.assertEqual(self.client_for(self.student).get(URL).data[0]["deadline"], self.term.add_drop_end)
