from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsStudent
from automations.models import StudyBlock, StudyPreference
from .services import build
from .demo import enabled


class Hours(serializers.Serializer):
    start_hour = serializers.IntegerField(min_value=0, max_value=23)
    end_hour = serializers.IntegerField(min_value=1, max_value=24)


class Decision(serializers.Serializer):
    exam = serializers.IntegerField(min_value=1)
    start = serializers.DateTimeField()
    skip = serializers.BooleanField(default=False)


@api_view(["GET", "PUT", "POST"])
@permission_classes([IsStudent])
def plan(request):
    if request.method == "GET":
        return Response({**build(request.user), "demo": enabled(request.user)})
    payload = (Hours if request.method == "PUT" else Decision)(data=request.data)
    payload.is_valid(raise_exception=True)
    data = payload.validated_data
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=request.user.pk)
        if request.method == "PUT":
            if data["end_hour"] <= data["start_hour"]:
                raise ValidationError("End time must be after start time.")
            StudyPreference.objects.update_or_create(student=user, defaults=data)
        else:
            # Check the latest calendar under the student lock, including other open tabs.
            proposal = next((p for p in build(user)["proposals"]
                             if p["exam"] == data["exam"] and data["start"] in p["options"]), None)
            if not proposal:
                raise ValidationError("This time is no longer available. Refresh your plan.")
            if proposal["replace"] and not data["skip"]:
                StudyBlock.objects.filter(student=user, pk=proposal["replace"]).delete()
            StudyBlock.objects.create(student=user, exam_id=data["exam"], starts_at=data["start"],
                                      topic=proposal["topic"], skipped=data["skip"])
    return Response(status=204)


@api_view(["DELETE"])
@permission_classes([IsStudent])
def remove(request, pk):
    get_object_or_404(StudyBlock, pk=pk, student=request.user, skipped=False).delete()
    return Response(status=204)
