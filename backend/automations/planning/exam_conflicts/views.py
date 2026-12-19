"""Check an assessment time against approved rosters without exposing other classes."""
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from grades.models import GradingComponent
from automations.models import Exam
from .services import MAX_MINUTES, announce_change, check_slot


class ExamTime(serializers.Serializer):
    starts_at = serializers.DateTimeField()
    minutes = serializers.IntegerField(min_value=1, max_value=MAX_MINUTES, required=False)
    allow_conflicts = serializers.BooleanField(default=False)

    def validate_starts_at(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Choose a future date.")
        return value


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
