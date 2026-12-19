from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.permissions import IsHeadOrAdmin
from departments.models import Department
from .services import matrix


@api_view(["GET"])
@permission_classes([IsHeadOrAdmin])
def coverage(request):
    departments = Department.objects.order_by("code")
    if request.user.role == "HEAD":
        departments = departments.filter(pk=request.user.department_id)
    options = list(departments.values("id", "code", "name"))
    if not options:
        return Response({"departments": []})
    selected = serializers.IntegerField(min_value=1).run_validation(
        request.query_params.get("department", options[0]["id"]),
    )
    department = get_object_or_404(departments, pk=selected)
    return Response({"departments": options, "selected": selected, **matrix(department)})
