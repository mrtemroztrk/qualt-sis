from rest_framework.decorators import api_view
from rest_framework.response import Response
from .services import agenda


@api_view(["GET"])
def calendar(request):
    return Response(agenda(request.user))
