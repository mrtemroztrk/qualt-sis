from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from .services import ROLES, summary


@api_view(["GET"])
def digest(request):
    if request.user.role not in ROLES:
        raise PermissionDenied()
    return Response(summary(request.user, timezone.now(), request.query_params.get("range") == "next"))
