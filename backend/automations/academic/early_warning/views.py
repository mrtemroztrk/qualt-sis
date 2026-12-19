from django.db.models import F, Q
from rest_framework.decorators import api_view
from rest_framework.response import Response

from automations.models import Progress, Policy
from .services import visible_progress


@api_view(["GET"])
def progress(request):
    user = request.user
    records = Progress.objects.filter(
        student__is_active=True, student__role="STUDENT", outcome__is_active=True,
        student__department_id=F("outcome__department_id"),
    ).select_related("student", "outcome")
    if user.role == "STUDENT":
        records = records.filter(student=user)
    elif user.role == "HEAD":
        records = records.filter(Q(student__advisor=user) | Q(student__department_id=user.department_id))
    elif user.role == "INSTRUCTOR":
        records = records.filter(student__advisor=user)
    elif user.role != "ADMIN":
        records = records.none()
    targets = dict(Policy.objects.values_list("department_id", "target"))
    return Response([{
        "target": targets.get(row.student.department_id, Policy().target),
        "id": row.pk, "student": row.student.student_no or row.student.email,
        "outcome": str(row.outcome), "previous": row.previous, "score": row.score,
        "status": row.status, "evidence": row.evidence, "updated": row.updated_at,
    } for row in visible_progress(records.order_by("student__student_no", "outcome__code"))])
