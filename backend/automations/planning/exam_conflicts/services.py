from datetime import timedelta

from grades.services import graded_students
from automations.models import Exam
from automations.notifications.inbox.services import notify

MAX_MINUTES = 360


def check_slot(component, start, minutes):
    end = start + timedelta(minutes=minutes)
    nearby = Exam.objects.exclude(component=component).filter(
        starts_at__gt=start - timedelta(minutes=MAX_MINUTES), starts_at__lt=end,
    ).select_related("component__section")
    students = set(graded_students(component.section).values_list("pk", flat=True))
    affected = set()
    busy = False
    for other in nearby:
        if other.starts_at + timedelta(minutes=other.minutes) <= start:
            continue
        section = other.component.section
        if section.instructor_id == component.section.instructor_id:
            busy = True
        affected.update(graded_students(section).filter(pk__in=students).values_list("pk", flat=True))
    return {"students": len(affected), "instructor_busy": busy}


def announce_change(exam, action):
    part = exam.component
    key = f"exam-change:{exam.pk}:{exam.updated_at.timestamp()}:{action}"
    message = f"{part.section.course.code} · {part.name} was {action}. Check your exam calendar."
    for student in graded_students(part.section):
        notify(student.pk, key, message)
