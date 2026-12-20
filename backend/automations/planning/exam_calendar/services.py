from datetime import timedelta

from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from grades.services import student_section_ids
from automations.models import Exam
from automations.planning.exam_conflicts.services import MAX_MINUTES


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
