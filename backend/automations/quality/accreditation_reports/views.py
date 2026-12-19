from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from courses.models import Section
from grades.services import student_section_ids
from automations.access import manages_outcomes, staff_sections, teaches
from automations.models import Week
from .exports import export
from .services import generate


@api_view(["GET"])
def sections(request):
    if request.user.role == "STUDENT":
        visible = Section.objects.filter(pk__in=student_section_ids(request.user)).select_related("course", "term")
    else:
        visible = staff_sections(request.user)
    return Response([{"id": s.pk, "name": str(s), "teaches": teaches(request.user, s)}
                     for s in visible.order_by("-term__registration_start", "course__code", "number")])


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
        "exams": [{"id": c.pk, "name": c.name, "starts_at": c.exam.starts_at if hasattr(c, "exam") else None,
                   "minutes": c.exam.minutes if hasattr(c, "exam") else 60}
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
