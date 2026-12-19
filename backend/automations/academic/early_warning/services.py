"""Use the existing published PO profile and the same latest-attempt selection."""
from django.db import transaction

from accounts.models import User
from course_registration.models import Registration
from grades.models import Grade
from learning_outcomes.models import OutcomeLink
from learning_outcomes.scoring import program_outcome_profile, student_learning_outcome_scores
from automations.models import Policy, Progress
from automations.notifications.inbox.services import notify


def explain(student):
    learning = student_learning_outcome_scores(student)
    evidence = {}
    grades = Grade.objects.filter(
        student=student, component__published_at__isnull=False,
        component__outcome_links__learning_outcome_id__in=learning,
    ).values("component_id", "score", "component__name", "component__max_score",
             "component__section_id", "component__outcome_links__learning_outcome_id",
             "component__outcome_links__weight")
    by_outcome = {}
    for grade in grades:
        key = (grade["component__outcome_links__learning_outcome_id"], grade["component__section_id"])
        by_outcome.setdefault(key, []).append(grade)
    links = OutcomeLink.objects.filter(learning_outcome_id__in=learning).select_related("learning_outcome")
    for link in links:
        lo = link.learning_outcome
        score, section = learning[lo.pk]
        for grade in by_outcome.get((lo.pk, section.pk), []):
            evidence.setdefault(link.program_outcome_id, []).append({
                "id": grade["component_id"], "course": section.course.code, "component": grade["component__name"],
                "lo_title": lo.title, "result": f"{grade['score']}/{grade['component__max_score']}", "lo": lo.code,
                "lo_score": round(float(score), 2), "po_weight": link.weight,
                "lo_weight": grade["component__outcome_links__weight"],
            })
    return evidence


def visible_progress(records):
    """Hide a stale snapshot immediately when a grade or enrollment is withdrawn."""
    rows = list(records)
    students = {row.student_id for row in rows}
    approved = set()
    for student, items in Registration.objects.filter(student_id__in=students).values_list("student_id", "approved_items"):
        approved.update((student, item["section"]) for item in items)
    grades = Grade.objects.filter(student_id__in=students, component__published_at__isnull=False)
    visible = {
        (student, component, f"{score}/{maximum}")
        for student, component, section, score, maximum in grades.values_list(
            "student_id", "component_id", "component__section_id", "score", "component__max_score",
        ) if (student, section) in approved
    }
    for row in rows:
        if all((row.student_id, part["id"], part["result"]) in visible for part in row.evidence):
            yield row


def status(score, count, policy):
    if score is None or count < policy.minimum:
        return "insufficient"
    if score < policy.risk:
        return "risk"
    return "watch" if score < policy.target else "on_track"


@transaction.atomic
def assess(student):
    policy = Policy.objects.filter(department_id=student.department_id).first() or Policy()
    profile = program_outcome_profile(student)
    sources = explain(student)
    Progress.objects.filter(student=student).exclude(outcome_id__in=[p["id"] for p in profile]).delete()
    for item in profile:
        evidence = sources.get(item["id"], [])
        score = float(item["score"]) if item["score"] is not None else None
        state = status(score, len({row["id"] for row in evidence}), policy)
        record, created = Progress.objects.select_for_update().get_or_create(
            student=student, outcome_id=item["id"], defaults={"status": state, "score": score, "evidence": evidence},
        )
        prior = None if created else record.status
        if not created and (record.score, prior, record.evidence) != (score, state, evidence):
            if not {p["id"] for p in record.evidence}.issubset({p["id"] for p in evidence}):
                record.previous = None
            elif record.score != score:
                record.previous = record.score
            record.score, record.status, record.evidence = score, state, evidence
            record.save()
        if prior in ("on_track", "insufficient") and state == "watch":
            notify(student.pk, f"progress:{record.pk}:{record.updated_at.timestamp()}:watch",
                   f"{item['code']} is below target. Review your published assessments.")
        if state != prior and (state == "risk" or prior == "risk"):
            change = "needs attention" if state == "risk" else "is no longer flagged"
            key = f"progress:{record.pk}:{record.updated_at.timestamp()}:{state}"
            notify(student.pk, key, f"{item['code']} {change}. Review your published assessments.")
            notify(student.advisor_id, key, "An advisee's risk status changed. Review academic progress.")


def monitor():
    count = 0
    for student in User.objects.filter(role="STUDENT", is_active=True).iterator():
        count += 1
        assess(student)
    return count
