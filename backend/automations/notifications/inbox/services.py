from contextvars import ContextVar
from datetime import timedelta

from django.utils import timezone

from accounts.models import User
from course_registration.models import Registration
from courses.models import Term
from grades.services import graded_students
from library_reservations.models import Reservation
from student_feedback.models import SharingRequest
from automations.models import Exam, Notification

current_run = ContextVar("automation_run", default=None)


def notify(recipient, event, message):
    if recipient:
        Notification.objects.get_or_create(
            recipient_id=recipient, event=event, defaults={"message": message, "run_id": current_run.get()},
        )


def reminders():
    from automations.planning.study_plan.services import remind
    now = timezone.now()
    count = remind(now)
    for exam in Exam.objects.filter(
        starts_at__gt=now, starts_at__lte=now + timedelta(days=1),
    ).select_related("component__section__course", "component__section__term"):
        count += 1
        part = exam.component
        notify(part.section.instructor_id, f"teaching-exam:{exam.pk}:{exam.starts_at.timestamp()}",
               f"{part.section} · You have {part.name} within 24 hours.")
        for student in graded_students(part.section):
            notify(student.pk, f"exam:{exam.pk}:{exam.starts_at.timestamp()}",
                   f"{part.section.course.code} · {part.name} starts within 24 hours.")
    for booking in Reservation.objects.filter(
        status=Reservation.Status.CONFIRMED, starts_at__gt=now, starts_at__lte=now + timedelta(minutes=30),
    ).select_related("room"):
        count += 1
        notify(booking.student_id, f"room:{booking.pk}", f"Your booking for {booking.room.name} starts within 30 minutes.")
    for term in Term.objects.filter(registration_start__lte=now, registration_end__gt=now,
                                    registration_end__lte=now + timedelta(days=2)):
        count += 1
        submitted = Registration.objects.filter(term=term, status__in=["SUBMITTED", "APPROVED"])
        students = User.objects.filter(role="STUDENT", is_active=True).exclude(pk__in=submitted.values("student_id"))
        for pk in students.values_list("pk", flat=True):
            notify(pk, f"registration:{term.pk}:{term.registration_end.timestamp()}",
                   f"Registration for {term} closes within 48 hours.")
    for sharing in SharingRequest.objects.filter(
        state=SharingRequest.State.PENDING, feedback__deleted_at=None, created_at__lte=now - timedelta(days=1),
    ).select_related("feedback"):
        count += 1
        notify(sharing.feedback.student_id, f"consent:{sharing.pk}", "A feedback sharing request needs your decision.")
    return count
