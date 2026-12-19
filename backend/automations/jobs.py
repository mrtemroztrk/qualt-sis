"""Single entry point for Celery Beat. Import models only after Django starts."""
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
app = Celery("automations", broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"))


@app.task(ignore_result=True)
def tick():
    from .advising import follow_up
    from .waitlist import advance
    from .notifications import reminders
    advance()
    reminders()
    follow_up()


@app.task(ignore_result=True)
def academic():
    from .health import check_departments
    from .monitoring import monitor
    from .reports import refresh_reports
    from .revision import remind
    monitor()
    refresh_reports()
    check_departments()
    remind()


app.conf.beat_schedule = {
    "offers-and-reminders": {"task": tick.name, "schedule": 60, "options": {"expires": 60}},
    "academic-review": {"task": academic.name, "schedule": 300, "options": {"expires": 300}},
}
