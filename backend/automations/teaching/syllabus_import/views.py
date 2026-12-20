from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from automations.access import staff_sections
from . import services


@api_view(["POST"])
def preview(request, pk):
    section = get_object_or_404(staff_sections(request.user), pk=pk)
    return Response(services.preview(services.read_pdf(request.FILES.get("file")), section))


@api_view(["POST"])
def confirm(request, pk):
    return Response(services.apply(request.user, pk, request.data))
