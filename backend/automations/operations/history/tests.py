from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase

from automations.jobs import run_once, run_requested
from automations.models import JobRun
from course_registration.tests.base import CourseWorld
from .services import execute, reserve

URL = "/api/automations/runs/"


class HistoryTests(CourseWorld, TestCase):
    def setUp(self):
        self.build_world()
        self.admin_api = self.client_for(self.admin)

    @patch("automations.jobs.run_requested.apply_async")
    def test_admin_queue_and_single_execution(self, enqueue):
        for user in (self.student, self.head, self.advisor):
            api = self.client_for(user)
            self.assertEqual(api.get(URL).status_code, 403)
            self.assertEqual(api.post(URL + "progress/").status_code, 403)
        self.assertEqual(self.admin_api.post(URL + "unknown/").status_code, 404)
        response = self.admin_api.post(URL + "reminders/")
        self.assertEqual(response.status_code, 202)
        pk = response.data["id"]
        self.assertEqual(self.admin_api.post(URL + "reminders/").status_code, 409)
        enqueue.assert_called_once()
        run_requested.run(pk)
        run_requested.run(pk)
        run = JobRun.objects.get(pk=pk)
        self.assertEqual((run.status, run.notices, run.processed), ("success", 2, 1))
        self.assertEqual(run.requested_by, self.admin)
        run_once("reminders")
        self.assertEqual(JobRun.objects.first().notices, 0)
        self.assertEqual(self.admin_api.get(URL).status_code, 200)

    @patch("automations.jobs.run_requested.apply_async", side_effect=RuntimeError("private queue details"))
    def test_queue_failure_and_recovery(self, enqueue):
        response = self.admin_api.post(URL + "waitlist/")
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("private", str(self.admin_api.get(URL).data))
        self.assertEqual(JobRun.objects.get().status, "failed")
        first = reserve("waitlist", "manual")
        self.move_clock(self.now + timedelta(minutes=16))
        jobs = self.admin_api.get(URL).data
        self.assertFalse(next(job for job in jobs if job["key"] == "waitlist")["active"])
        self.assertIsNotNone(reserve("waitlist", "scheduled"))
        first.refresh_from_db()
        self.assertEqual(first.status, "failed")

    def test_task_failure_is_visible_without_exposing_the_exception(self):
        run = reserve("revision", "scheduled")
        with self.assertLogs("automations.operations.history.services", level="ERROR"):
            with self.assertRaises(ValueError):
                execute(run.pk, lambda: int("private details"))
        run.refresh_from_db()
        self.assertEqual(run.status, "failed")
        self.assertNotIn("private details", run.error)
