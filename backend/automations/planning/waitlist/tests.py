from datetime import timedelta
from django.test import TestCase
from course_registration.tests.base import CourseWorld
from course_registration.services import add_section, remove_section, RegistrationConflict
from courses.views import sections_with_details
from automations.models import WaitEntry
from automations.planning.waitlist.services import advance, join

URL = "/api/automations/waitlist/"


class WaitlistTests(CourseWorld, TestCase):
    def setUp(self):
        self.build_world()
        self.section.quota = 1
        self.section.save()
        self.third = self.user("third@example.test", "STUDENT", department=self.cse, class_year=3)
        self.form = add_section(self.student.pk, self.section.pk)

    def free(self):
        remove_section(self.student.pk, self.form.items.get().pk)

    def test_queue_priority_expiry_and_accept(self):
        first = join(self.other_student, self.section.pk)
        second = join(self.third, self.section.pk)
        self.assertFalse(self.other_student.registrations.exists())
        self.free()
        with self.assertRaises(RegistrationConflict):
            add_section(self.student.pk, self.section.pk)
        advance()
        first.refresh_from_db()
        self.assertEqual(first.expires_at, self.now + timedelta(hours=2))
        self.assertEqual(sections_with_details().get(pk=self.section.pk).seats_taken, 1)
        with self.assertRaises(RegistrationConflict):
            add_section(self.student.pk, self.section.pk)
        self.assertEqual(self.client_for(self.student).post(f"{URL}{first.pk}/").status_code, 404)
        self.assertEqual(self.client_for(self.third).post(f"{URL}{second.pk}/").status_code, 409)
        self.move_clock(self.now + timedelta(hours=2))
        self.assertEqual(self.client_for(self.other_student).post(f"{URL}{first.pk}/").status_code, 409)
        advance()
        self.assertEqual(self.client_for(self.third).post(f"{URL}{second.pk}/").status_code, 204)
        self.assertEqual(self.section.registration_items.get().registration.student_id, self.third.pk)
        self.assertFalse(WaitEntry.objects.exists())

    def test_acceptance_rechecks_eligibility_and_never_bypasses_approval(self):
        entry = join(self.other_student, self.section.pk)
        self.free()
        advance()
        self.other_student.class_year = 1
        self.other_student.save()
        client = self.client_for(self.other_student)
        self.assertEqual(client.post(f"{URL}{entry.pk}/").status_code, 409)
        self.assertFalse(self.other_student.registrations.exists())
        self.other_student.class_year = 3
        self.other_student.save()
        self.assertEqual(client.post(f"{URL}{entry.pk}/").status_code, 204)
        self.assertEqual(self.other_student.registrations.get().status, "DRAFT")

    def test_skip_changed_eligibility_and_decline(self):
        join(self.other_student, self.section.pk)
        entry = join(self.third, self.section.pk)
        self.other_student.class_year = 1
        self.other_student.save()
        self.free()
        advance()
        entry.refresh_from_db()
        self.assertIsNotNone(entry.expires_at)
        client = self.client_for(self.third)
        self.assertEqual(client.delete(f"{URL}{entry.pk}/").status_code, 204)
        self.assertFalse(WaitEntry.objects.exists())

    def test_join_endpoint(self):
        self.assertEqual(self.client_for(self.advisor).get(URL).status_code, 403)
        self.assertEqual(self.client_for(self.student).get(URL).data["sections"], [])
        client = self.client_for(self.other_student)
        self.assertEqual(client.get(URL).data["sections"][0]["id"], self.section.pk)
        for _ in range(2):
            response = client.post(URL, {"section": self.section.pk}, format="json")
            self.assertEqual(response.status_code, 200)
        self.assertEqual(WaitEntry.objects.count(), 1)
