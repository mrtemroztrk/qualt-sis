"""Configuration checks and grading reminders use the last approved roster."""
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from accounts.models import User
from grades.services import graded_students, weight_total
from learning_outcomes.models import OutcomeLink
from program_outcomes.models import ProgramOutcome
from automations.notifications.inbox.services import notify


def checks(section):
    parts = section.grading_components.select_related("exam")
    outcomes = section.course.learning_outcomes.filter(is_active=True)
    issues = []
    if weight_total(section) != 100:
        issues.append("Assessment weights must total 100% before publication.")
    if not outcomes.exists():
        issues.append("No active learning outcomes.")
    for lo in outcomes:
        if not lo.component_links.filter(component__section=section).exists():
            issues.append(f"{lo.code} has no assessment.")
        if not lo.program_links.filter(program_outcome__is_active=True).exists():
            issues.append(f"{lo.code} has no active program outcome.")
    roster = set(graded_students(section).values_list("pk", flat=True))
    now = timezone.now()
    for part in parts:
        if hasattr(part, "exam") and part.exam.starts_at + timedelta(minutes=part.exam.minutes) > now:
            continue
        if not part.is_published and not hasattr(part, "exam") and not part.grades.exists():
            continue
        missing = roster.difference(part.grades.values_list("student_id", flat=True))
        if missing:
            issues.append(f"{part.name} has {len(missing)} missing grade(s).")
    return issues


def gaps(department_id):
    return ProgramOutcome.objects.filter(
        department_id=department_id, is_active=True,
    ).exclude(learning_links__in=active_links(department_id))


def active_links(department_id):
    return OutcomeLink.objects.filter(
        Q(learning_outcome__course__department_id=department_id) | Q(learning_outcome__course__kind="ELECTIVE"),
        program_outcome__department_id=department_id, learning_outcome__is_active=True,
        learning_outcome__course__is_active=True,
    )


def check_departments():
    count = 0
    for head in User.objects.filter(role="HEAD", is_active=True, department__isnull=False):
        count += 1
        for po in gaps(head.department_id):
            notify(head.pk, f"gap:{po.pk}", f"{po.code} has no active learning outcome linked to it.")
    return count
