"""Build a revision list from the LOs linked to each upcoming assessment."""
from datetime import timedelta

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from grades.services import graded_students
from learning_outcomes.scoring import learning_outcome_scores, rounded
from .exams import upcoming
from .models import Exam, Policy
from .notifications import notify


def review_rows(exam, scores, target, student_id=None):
    rows = []
    for link in exam.component.outcome_links.all():
        outcome = link.learning_outcome
        if not outcome.is_active:
            continue
        row = {"code": outcome.code, "title": outcome.title}
        if student_id is not None:
            score = scores.get(student_id, {}).get(outcome.pk)
            row["score"] = float(rounded(score)) if score is not None else None
            row["priority"] = score is not None and score < target
        else:
            values = [s[outcome.pk] for s in scores.values() if outcome.pk in s]
            row["measured"] = len(values)
            row["below"] = sum(value < target for value in values)
            row["priority"] = row["below"] > 0
        rows.append(row)
    if student_id is not None:
        rows.sort(key=lambda r: (not r["priority"], r["score"] is None, r["score"]))
    else:
        rows.sort(key=lambda r: -r["below"])
    return rows


def groups(exams, student=None):
    """Reuse the roster and score calculation for exams in the same section."""
    targets = dict(Policy.objects.values_list("department_id", "target"))
    cache = {}
    for exam in exams.prefetch_related("component__outcome_links__learning_outcome"):
        section = exam.component.section
        if section.pk not in cache:
            ids = [student.pk] if student else list(graded_students(section).values_list("pk", flat=True))
            cache[section.pk] = (ids, learning_outcome_scores(section, ids, published_only=True))
        ids, scores = cache[section.pk]
        yield exam, targets.get(section.course.department_id, Policy().target), ids, scores


@api_view(["GET"])
def plan(request):
    user = request.user
    student = user if user.role == "STUDENT" else None
    result = []
    for exam, target, _, scores in groups(upcoming(user), student):
        result.append({
            "id": exam.pk, "section": str(exam.component.section), "name": exam.component.name,
            "start": exam.starts_at, "target": target,
            "topics": review_rows(exam, scores, target, student.pk if student else None),
        })
    return Response(result)


def remind():
    now = timezone.now()
    exams = Exam.objects.filter(
        starts_at__gt=now, starts_at__lte=now + timedelta(days=7),
    ).select_related("component__section__course", "component__section__term")
    for exam, target, students, scores in groups(exams):
        part = exam.component
        key = f"revision:{exam.pk}:{exam.starts_at.timestamp()}"
        name = f"{part.section.course.code} · {part.name}"
        if any(row["priority"] for row in review_rows(exam, scores, target)):
            notify(part.section.instructor_id, key + ":teacher",
                   f"{name} · Check class revision priorities before the assessment.")
        for pk in students:
            if any(row["priority"] for row in review_rows(exam, scores, target, pk)):
                notify(pk, key, f"{name} · Open your revision plan to see topics to revisit this week.")
