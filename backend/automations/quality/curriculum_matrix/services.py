"""A cell holds the actual links from an active course to a department PO."""
from collections import defaultdict

from django.db.models import Q

from courses.models import Course
from automations.quality.academic_checks.services import active_links


def matrix(department):
    outcomes = list(department.program_outcomes.filter(is_active=True).values("id", "code", "title"))
    links = active_links(department.pk).filter(program_outcome__is_active=True).select_related("learning_outcome")
    cells = defaultdict(lambda: defaultdict(list))
    for link in links:
        lo = link.learning_outcome
        cells[lo.course_id][link.program_outcome_id].append({
            "code": lo.code, "title": lo.title, "weight": link.weight,
        })

    # Include unlinked mandatory courses so missing mappings remain visible.
    courses = Course.objects.filter(
        Q(department=department) | Q(kind="ELECTIVE", pk__in=list(cells)), is_active=True,
    ).order_by("code")
    rows = []
    covered = set()
    for course in courses:
        mappings = cells[course.pk]
        covered.update(mappings)
        rows.append({"code": course.code, "name": course.name, "cells": mappings})
    return {
        "outcomes": outcomes, "courses": rows,
        "uncovered": [po["code"] for po in outcomes if po["id"] not in covered],
    }
