"""Single entry point for Celery Beat. Import models only after Django starts."""
import os

from celery import Celery
from celery.schedules import crontab
from django.utils.module_loading import import_string

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
app = Celery("automations", broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"))


app.conf.timezone = "Europe/Istanbul"

# Only these handlers may be scheduled or requested by an administrator.
JOBS = {
    "waitlist": ("Course waitlist", 60, "planning.waitlist.services.advance"),
    "reminders": ("Deadline reminders", 60, "notifications.inbox.services.reminders"),
    "advising": ("Registration follow-up", 60, "planning.registration_tracker.services.follow_up"),
    "progress": ("Early warnings", 300, "academic.early_warning.services.monitor"),
    "reports": ("Section reports", 300, "quality.accreditation_reports.services.refresh_reports"),
    "coverage": ("Department checks", 300, "quality.academic_checks.services.check_departments"),
    "revision": ("Revision reminders", 300, "academic.revision_planner.services.remind"),
    "digest": ("Weekly digest", None, "notifications.weekly_digest.services.deliver"),
}


def run_once(key, source="command"):
    from .operations.history.services import execute, reserve
    handler = import_string("automations." + JOBS[key][2])
    run = reserve(key, source)
    if run:
        execute(run.pk, handler)
    return run


@app.task(ignore_result=True)
def scheduled(key):
    run_once(key, "scheduled")


@app.task(ignore_result=True)
def run_requested(pk):
    from .models import JobRun
    from .operations.history.services import execute
    run = JobRun.objects.get(pk=pk)
    execute(pk, import_string("automations." + JOBS[run.job][2]))


app.conf.beat_schedule = {
    key: {
        "task": scheduled.name, "args": (key,),
        "schedule": interval or crontab(day_of_week="mon", hour=8, minute=0),
        "options": {"expires": interval or 3600},
    }
    for key, (_, interval, _) in JOBS.items()
}
