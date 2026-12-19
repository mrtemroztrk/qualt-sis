from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.permissions import IsHeadOrAdmin
from departments.models import Department
from automations.models import Policy
from .services import gaps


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
