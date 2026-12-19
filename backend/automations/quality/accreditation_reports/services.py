"""One aggregate report per section. Use published grades only, never student names."""
from statistics import mean

from accounts.models import User
from courses.models import Section
from grades.services import graded_students
from learning_outcomes.scoring import learning_outcome_scores
from automations.quality.academic_checks.services import checks
from automations.models import Policy, Report
from automations.notifications.inbox.services import notify


def summary(section, target):
    students = list(graded_students(section).values_list("pk", flat=True))
    scores = learning_outcome_scores(section, students, published_only=True)
    rows = []
    for outcome in section.course.learning_outcomes.filter(is_active=True):
        values = [float(s[outcome.pk]) for s in scores.values() if outcome.pk in s]
        met = sum(v >= target for v in values)
        rows.append({
            "code": outcome.code, "title": outcome.title, "measured": len(values),
            "average": round(mean(values), 2) if values else None,
            "met": met, "rate": round(met * 100 / len(values), 1) if values else None,
            "distribution": [sum(lo <= v < hi for v in values) for lo, hi in [(0, 50), (50, 70), (70, 101)]],
            "links": [f"{l.program_outcome.department.code} {l.program_outcome.code} ({l.weight})"
                      for l in outcome.program_links.filter(program_outcome__is_active=True,
                                                          program_outcome__department__isnull=False)
                      .select_related("program_outcome__department")],
        })
    return rows, len(students)


def generate(section):
    policy = Policy.objects.filter(department_id=section.course.department_id).first() or Policy()
    rows, size = summary(section, policy.target)
    previous = Section.objects.filter(
        course=section.course, number=section.number, term__registration_start__lt=section.term.registration_start,
    ).order_by("-term__registration_start").first()
    if previous:
        before, _ = summary(previous, policy.target)
        averages = {row["code"]: row["average"] for row in before}
        for row in rows:
            row["previous"] = averages.get(row["code"])
    return {
        "section": str(section), "roster": size, "target": policy.target, "outcomes": rows,
        "previous_term": str(previous.term) if previous else None, "issues": checks(section),
        "improve": [r["code"] for r in rows if r["average"] is not None and r["average"] < policy.target],
    }


def refresh_reports():
    count = 0
    for section in Section.objects.select_related("course", "term").iterator():
        count += 1
        data = generate(section)
        old = Report.objects.filter(section=section).first()
        if not old or old.data != data:
            Report.objects.update_or_create(section=section, defaults={"data": data})
        for warning in data["issues"]:
            notify(section.instructor_id, f"health:{section.pk}:{warning}", f"{section} · {warning}")
        if any(row["measured"] for row in data["outcomes"]):
            heads = User.objects.filter(role="HEAD", department_id=section.course.department_id,
                                        department__isnull=False, is_active=True)
            for pk in [section.instructor_id, *heads.values_list("pk", flat=True)]:
                notify(pk, f"report:{section.pk}", f"The outcome report for {section} is ready.")
        for component in section.grading_components.filter(published_at__isnull=False):
            approved = graded_students(section)
            for grade in component.grades.filter(student__in=approved):
                notify(grade.student_id, f"grade:{grade.pk}:{component.published_at.timestamp()}:{grade.updated_at.timestamp()}",
                       f"{section.course.code} · {component.name} has a published grade.")
    return count
