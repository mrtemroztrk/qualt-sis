from datetime import timedelta

from django.test import TestCase

from automations.models import Exam, Notification, Policy
from automations.academic.revision_planner.services import remind
from learning_outcomes.tests.base import ScoreWorld

PATH = "/api/automations/revision/"


class RevisionTests(ScoreWorld, TestCase):
    def setUp(self):
        self.build_score_world()
        self.build_pdf_example()
        self.final = self.grading_component("Final", "20")
        self.midterm.weight = self.project.weight = 40
        self.midterm.save(update_fields=["weight"])
        self.project.save(update_fields=["weight"])
        self.link(self.final, self.lo1, 40)
        self.link(self.final, self.lo2, 60)
        self.grade(self.final, self.student, "5")  # Not published.
        self.exam = Exam.objects.create(component=self.final, starts_at=self.now + timedelta(days=7))
        Policy.objects.create(department=self.cse, target=85)

    def topics(self, user):
        return self.client_for(user).get(PATH).data[0]["topics"]

    def test_student_sees_only_own_published_scores_and_teacher_gets_counts(self):
        rows = self.topics(self.student)
        self.assertEqual([r["code"] for r in rows], ["LO2", "LO1"])
        self.assertEqual([r["score"] for r in rows], [82.86, 86])
        self.assertEqual([r["priority"] for r in rows], [True, False])
        for row in self.topics(self.other_student):
            self.assertIsNone(row["score"])
            self.assertFalse(row["priority"])
        staff = self.topics(self.advisor)
        self.assertEqual(staff[0]["below"], 1)
        self.assertEqual(staff[0]["measured"], 1)
        self.assertNotIn("score", staff[0])
        self.assertEqual(self.client_for(self.other_instructor).get(PATH).data, [])
        self.assertEqual(self.client_for(self.admin).get(PATH).status_code, 403)
        self.student.registrations.update(approved_items=[])
        self.assertEqual(self.client_for(self.student).get(PATH).data, [])

    def test_reminders_are_scoped_to_seven_days_and_active_links(self):
        self.move_clock(self.now - timedelta(minutes=1))
        remind()
        self.assertFalse(Notification.objects.exists())
        self.move_clock(self.now)
        remind()
        remind()
        self.assertCountEqual(Notification.objects.values_list("recipient_id", flat=True),
                              [self.student.pk, self.advisor.pk])
        self.lo2.is_active = False
        self.lo2.save()
        self.assertEqual([row["code"] for row in self.topics(self.student)], ["LO1"])
        self.move_clock(self.exam.starts_at)
        self.assertEqual(self.client_for(self.student).get(PATH).data, [])
