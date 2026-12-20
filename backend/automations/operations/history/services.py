"""The worker, the management command and the admin panel share the same run log."""
import logging
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from automations.models import JobRun, Notification
from automations.notifications.inbox.services import current_run

logger = logging.getLogger(__name__)
QUEUE_LIMIT = timedelta(minutes=15)
RUN_LIMIT = timedelta(hours=1)


def is_active(row):
    if row["status"] == "queued":
        return timezone.now() - row["queued_at"] < QUEUE_LIMIT
    if row["status"] == "running":
        return timezone.now() - row["started_at"] < RUN_LIMIT
    return False


def reserve(job, source, user=None):
    now = timezone.now()
    # Release a request lost in transit or a worker terminated before cleanup.
    JobRun.objects.filter(job=job, status="queued", queued_at__lte=now - QUEUE_LIMIT).update(
        status="failed", finished_at=now, error="Worker did not start within 15 minutes.",
    )
    JobRun.objects.filter(job=job, status="running", started_at__lte=now - RUN_LIMIT).update(
        status="failed", finished_at=now, error="Worker did not finish within one hour.",
    )
    try:
        with transaction.atomic():
            return JobRun.objects.create(job=job, source=source, requested_by=user)
    except IntegrityError:
        if JobRun.objects.filter(job=job, status__in=["queued", "running"]).exists():
            return None
        raise


def execute(pk, handler):
    claimed = JobRun.objects.filter(pk=pk, status="queued").update(status="running", started_at=timezone.now())
    if not claimed:
        return
    token = current_run.set(pk)
    try:
        processed = handler()
    except Exception:
        logger.exception("Automation run %s failed", pk)
        finish(pk, "failed", error="Task failed. Check the worker log using the run ID.")
        raise
    else:
        finish(pk, "success", processed=processed)
    finally:
        current_run.reset(token)


def finish(pk, status, processed=0, error=""):
    JobRun.objects.filter(pk=pk, status__in=["queued", "running"]).update(
        status=status, finished_at=timezone.now(), processed=processed,
        notices=Notification.objects.filter(run_id=pk).count(), error=error,
    )
