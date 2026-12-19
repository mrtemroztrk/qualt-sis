"""Thin HTTP adapters. Role and ownership checks apply before each operation."""
from django.db import transaction
from django.db.models import F, Q, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from accounts.permissions import IsHeadOrAdmin, IsStudent
from course_registration.services import add_section
from courses.models import Section
from departments.models import Department
from grades.models import GradingComponent
from grades.services import student_section_ids
from . import syllabus, waitlist
from .access import manages_outcomes, staff_sections, teaches
from .exports import export
from .health import gaps
from .models import Exam, Notification, Policy, Progress, WaitEntry, Week
from .monitoring import visible_progress
from .reports import generate


@api_view(["GET", "POST"])
def inbox(request):
    notices = Notification.objects.filter(recipient=request.user)
    if request.method == "POST":
        notices.filter(read=False).update(read=True)
    return Response(list(notices.values("id", "message", "created_at", "read")[:100]))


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
    return Response([{
        "id": row.pk, "student": row.student.student_no or row.student.email,
        "outcome": str(row.outcome), "previous": row.previous, "score": row.score,
        "status": row.status, "evidence": row.evidence, "updated": row.updated_at,
    } for row in visible_progress(records.order_by("student__student_no", "outcome__code"))])


class Thresholds(serializers.Serializer):
    department = serializers.IntegerField(min_value=1)
    risk = serializers.IntegerField(min_value=1, max_value=99)
    target = serializers.IntegerField(min_value=2, max_value=100)
    minimum = serializers.IntegerField(min_value=1, max_value=100)


@api_view(["GET", "PUT"])
@permission_classes([IsHeadOrAdmin])
def policies(request):
    departments = Department.objects.all()
    if request.user.role == "HEAD":
        departments = departments.filter(pk=request.user.department_id)
    if request.method == "PUT":
        form = Thresholds(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        department = get_object_or_404(departments, pk=data.pop("department"))
        if data["risk"] >= data["target"]:
            raise ValidationError("Risk threshold must be below the target.")
        Policy.objects.update_or_create(department=department, defaults=data)
    result = []
    for dept in departments.select_related("policy"):
        policy = getattr(dept, "policy", None) or Policy()
        result.append({"department": dept.pk, "name": dept.name, "target": policy.target,
                       "risk": policy.risk, "minimum": policy.minimum,
                       "gaps": [str(po) for po in gaps(dept.pk)]})
    return Response(result)


@api_view(["GET"])
def sections(request):
    if request.user.role == "STUDENT":
        visible = Section.objects.filter(pk__in=student_section_ids(request.user)).select_related("course", "term")
    else:
        visible = staff_sections(request.user)
    return Response([{"id": s.pk, "name": str(s)} for s in visible.order_by("-term__registration_start", "course__code", "number")])


@api_view(["GET"])
def detail(request, pk):
    user = request.user
    if user.role == "STUDENT":
        section = get_object_or_404(Section, pk=pk, pk__in=student_section_ids(user))
    else:
        section = get_object_or_404(staff_sections(user), pk=pk)
    parts = section.grading_components.select_related("exam")
    if user.role == "STUDENT":
        parts = parts.filter(exam__isnull=False)
    data = {
        "weeks": list(Week.objects.filter(section=section).values("number", "topic")),
        "exams": [{"id": c.pk, "name": c.name, "starts_at": c.exam.starts_at if hasattr(c, "exam") else None}
                  for c in parts],
        "teaches": teaches(user, section), "manages": manages_outcomes(user, section),
    }
    if user.role != "STUDENT":
        data["report"] = generate(section)
    return Response(data)


@api_view(["GET"])
def report(request, pk, extension):
    section = get_object_or_404(staff_sections(request.user), pk=pk)
    if extension not in ("pdf", "xlsx"):
        raise ValidationError("Choose pdf or xlsx.")
    return export(generate(section), extension)


@api_view(["POST"])
def preview(request, pk):
    section = get_object_or_404(staff_sections(request.user), pk=pk)
    return Response(syllabus.preview(syllabus.read_pdf(request.FILES.get("file")), section))


@api_view(["POST"])
def confirm(request, pk):
    return Response(syllabus.apply(request.user, pk, request.data))


@api_view(["PUT", "DELETE"])
def exam(request, pk):
    if request.user.role not in ("INSTRUCTOR", "HEAD"):
        raise PermissionDenied()
    component = get_object_or_404(GradingComponent, section__instructor=request.user, pk=pk)
    if request.method == "DELETE":
        Exam.objects.filter(component=component).delete()
    else:
        date = serializers.DateTimeField().run_validation(request.data.get("starts_at") if isinstance(request.data, dict) else None)
        if date <= timezone.now():
            raise ValidationError("Choose a future date.")
        Exam.objects.update_or_create(component=component, defaults={"starts_at": date})
    return Response(status=204)


@api_view(["GET", "POST"])
@permission_classes([IsStudent])
def queue(request):
    if request.method == "POST":
        pk = serializers.IntegerField(min_value=1).run_validation(request.data.get("section") if isinstance(request.data, dict) else None)
        return Response({"id": waitlist.join(request.user, pk).pk})
    now = timezone.now()
    entries = WaitEntry.objects.filter(student=request.user).select_related("section__course", "section__term")
    active = Q(term__registration_start__lte=now, term__registration_end__gt=now) | Q(
        term__add_drop_start__lte=now, term__add_drop_end__gt=now,
    )
    available = Section.objects.filter(active, course__is_active=True).exclude(
        registration_items__registration__student=request.user,
    ).select_related("course", "term")
    available = available.annotate(taken=Count("registration_items", distinct=True),
                                   queued=Count("waitentry", distinct=True, filter=Q(waitentry__expires_at__gt=now) |
                                                Q(waitentry__expires_at=None))).filter(quota__lte=F("taken") + F("queued"))
    return Response({
        "sections": [{"id": s.pk, "name": str(s)} for s in available.exclude(pk__in=entries.values("section"))],
        "entries": [{"id": e.pk, "name": str(e.section), "expires_at": e.expires_at,
                     "ahead": WaitEntry.objects.filter(section=e.section, pk__lt=e.pk, expires_at=None).count()}
                    for e in entries],
    })


@api_view(["POST", "DELETE"])
@permission_classes([IsStudent])
@transaction.atomic
def offer(request, pk):
    entry = get_object_or_404(WaitEntry, pk=pk, student=request.user)
    if request.method == "DELETE":
        entry.delete()
    else:
        add_section(request.user.pk, entry.section_id, offer_id=entry.pk)
    return Response(status=204)
