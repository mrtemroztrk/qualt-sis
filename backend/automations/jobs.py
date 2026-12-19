"""Single entry point for Celery Beat. Import models only after Django starts."""
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
app = Celery("automations", broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"))


@app.task(ignore_result=True)
def tick():
    from automations.planning.registration_tracker.services import follow_up
    from automations.planning.waitlist.services import advance
    from automations.notifications.inbox.services import reminders
    advance()
    reminders()
    follow_up()


@app.task(ignore_result=True)
def academic():
    from automations.quality.academic_checks.services import check_departments
    from automations.academic.early_warning.services import monitor
    from automations.quality.accreditation_reports.services import refresh_reports
    from automations.academic.revision_planner.services import remind
    monitor()
    refresh_reports()
    check_departments()
    remind()


app.conf.beat_schedule = {
    "offers-and-reminders": {"task": tick.name, "schedule": 60, "options": {"expires": 60}},
    "academic-review": {"task": academic.name, "schedule": 300, "options": {"expires": 300}},
}
