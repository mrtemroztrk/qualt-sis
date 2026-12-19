"""Check an assessment time against approved rosters without exposing other classes."""
from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from grades.models import GradingComponent
from grades.services import graded_students, student_section_ids
from .models import Exam
from .notifications import notify

MAX_MINUTES = 360


class ExamTime(serializers.Serializer):
    starts_at = serializers.DateTimeField()
    minutes = serializers.IntegerField(min_value=1, max_value=MAX_MINUTES, required=False)
    allow_conflicts = serializers.BooleanField(default=False)

    def validate_starts_at(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Choose a future date.")
        return value


def check_slot(component, start, minutes):
    end = start + timedelta(minutes=minutes)
    nearby = Exam.objects.exclude(component=component).filter(
        starts_at__gt=start - timedelta(minutes=MAX_MINUTES), starts_at__lt=end,
    ).select_related("component__section")
    students = set(graded_students(component.section).values_list("pk", flat=True))
    affected = set()
    busy = False
    for other in nearby:
        if other.starts_at + timedelta(minutes=other.minutes) <= start:
            continue
        section = other.component.section
        if section.instructor_id == component.section.instructor_id:
            busy = True
        affected.update(graded_students(section).filter(pk__in=students).values_list("pk", flat=True))
    return {"students": len(affected), "instructor_busy": busy}


def announce_change(exam, action):
    part = exam.component
    key = f"exam-change:{exam.pk}:{exam.updated_at.timestamp()}:{action}"
    message = f"{part.section.course.code} · {part.name} was {action}. Check your exam calendar."
    for student in graded_students(part.section):
        notify(student.pk, key, message)


@api_view(["POST", "PUT", "DELETE"])
@transaction.atomic
def schedule(request, pk):
    if request.user.role not in ("INSTRUCTOR", "HEAD"):
        raise PermissionDenied()
    component = get_object_or_404(
        GradingComponent.objects.select_for_update().select_related("section"),
        section__instructor=request.user, pk=pk,
    )
    current = Exam.objects.filter(component=component).first()
    if request.method == "DELETE":
        if current:
            if current.starts_at > timezone.now():
                announce_change(current, "cancelled")
            current.delete()
        return Response(status=204)

    form = ExamTime(data=request.data)
    form.is_valid(raise_exception=True)
    values = form.validated_data
    start = values["starts_at"]
    minutes = values.get("minutes", current.minutes if current else 60)
    conflicts = check_slot(component, start, minutes)
    if request.method == "POST":
        return Response(conflicts)
    if current and (start, minutes) == (current.starts_at, current.minutes):
        return Response(status=204)
    if any(conflicts.values()) and not values["allow_conflicts"]:
        return Response({"detail": "Check the conflicts and confirm the time again.", **conflicts}, status=409)
    exam, created = Exam.objects.update_or_create(
        component=component, defaults={"starts_at": start, "minutes": minutes},
    )
    if not created:
        announce_change(exam, "rescheduled")
    return Response(status=204)


def upcoming(user):
    exams = Exam.objects.filter(starts_at__gt=timezone.now()).select_related(
        "component__section__course", "component__section__term",
    ).order_by("starts_at", "pk")
    if user.role == "STUDENT":
        return exams.filter(component__section_id__in=student_section_ids(user))
    if user.role in ("INSTRUCTOR", "HEAD"):
        return exams.filter(component__section__instructor=user)
    raise PermissionDenied()


def agenda(user):
    rows = []
    for exam in upcoming(user):
        part = exam.component
        start = exam.starts_at
        end = start + timedelta(minutes=exam.minutes)
        row = {"id": exam.pk, "section": str(part.section), "name": part.name, "start": start,
               "end": end, "updated": exam.updated_at, "overlap": False}
        for earlier in reversed(rows):
            if earlier["start"] + timedelta(minutes=MAX_MINUTES) <= start:
                break
            if earlier["end"] > start:
                earlier["overlap"] = row["overlap"] = True
        rows.append(row)
    return rows


@api_view(["GET"])
def calendar(request):
    return Response(agenda(request.user))
