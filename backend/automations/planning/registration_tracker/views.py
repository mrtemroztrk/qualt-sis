from datetime import timedelta

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from .services import active_forms, deadline


@api_view(["GET"])
def tracker(request):
    now = timezone.now()
    user = request.user
    forms = active_forms(now)
    if user.role == "STUDENT":
        forms = forms.filter(student=user)
    elif user.role in ("INSTRUCTOR", "HEAD"):
        forms = forms.filter(student__advisor=user, status="SUBMITTED")
    else:
        raise PermissionDenied()
    rows = []
    for form in forms:
        end = deadline(form, now)
        waiting = form.status == "SUBMITTED" and form.submitted_at is not None
        rows.append({
            "id": form.pk, "term": str(form.term), "status": form.status, "deadline": end,
            "student": form.student.student_no or form.student.email,
            "submitted": form.submitted_at if waiting else None,
            "urgent": end - now <= timedelta(hours=24) or (waiting and now - form.submitted_at >= timedelta(hours=24)),
            "note": form.advisor_note if form.status == "RETURNED" else "",
            "has_advisor": bool(form.student.advisor_id),
        })
    rows.sort(key=lambda row: (not row["urgent"], row["deadline"], row["submitted"] or now))
    return Response(rows)
