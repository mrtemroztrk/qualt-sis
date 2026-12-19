from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from automations.jobs import JOBS, run_requested
from automations.models import JobRun
from .services import finish, is_active, reserve


@api_view(["GET"])
@permission_classes([IsAdmin])
def history(request):
    jobs = []
    for key, (label, interval, _) in JOBS.items():
        rows = list(JobRun.objects.filter(job=key).values(
            "id", "source", "status", "queued_at", "started_at", "finished_at", "processed", "notices", "error",
        )[:10])
        jobs.append({"key": key, "label": label, "interval": interval, "runs": rows,
                     "active": bool(rows) and is_active(rows[0])})
    return Response(jobs)


@api_view(["POST"])
@permission_classes([IsAdmin])
def start(request, key):
    if key not in JOBS:
        return Response({"detail": "Unknown job."}, status=404)
    run = reserve(key, "manual", request.user)
    if run is None:
        return Response({"detail": "Already queued or running."}, status=409)
    try:
        run_requested.apply_async(args=[run.pk], retry=False, expires=900)
    except Exception:
        finish(run.pk, "failed", error="Could not reach the task queue.")
        return Response({"detail": "Could not reach the task queue."}, status=503)
    return Response({"id": run.pk}, status=202)
