"""Optional local fixtures. Never offer the refresh action on a development database."""
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import APIException, NotFound
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsStudent
from automations.academic.early_warning.services import assess
from automations.models import Exam
from automations.notifications.inbox.services import notify
from course_registration.models import Registration
from courses.models import MeetingTime
from library_reservations.models import Reservation, StudyRoom
from library_reservations.services import book_room
from .services import CAMPUS, HOUR, busy_times, overlaps, student_blocks


def enabled(user):
    return (settings.TOUR_DEMO and settings.DEBUG and settings.DATABASES["default"]["NAME"] == "qualt_tour"
            and user.email == "demo.student@obs.test" and user.student_no == "DEMO-3003")


@api_view(["POST"])
@permission_classes([IsStudent])
@transaction.atomic
def refresh(request):
    if not enabled(request.user):
        raise NotFound()
    student = User.objects.select_for_update().get(pk=request.user.pk)
    form = Registration.objects.select_related("term").filter(student=student, term__year=2026, term__season="FALL").first()
    if not form:
        raise NotFound()
    now = timezone.now().astimezone(CAMPUS)
    term = form.term
    if not term.teaching_end or term.teaching_end < now.date() + timedelta(days=7):
        term.teaching_start = now.date() - timedelta(days=42)
        term.teaching_end = now.date() + timedelta(days=42)
        term.save(update_fields=["teaching_start", "teaching_end"])
    rooms = {"CSE 301": "B-204", "CSE 303": "A-102", "CSE 305": "B-108", "UNI 102": "A-203"}
    for code, room in rooms.items():
        MeetingTime.objects.filter(section__course__code=code, section__term=term, section__number=1,
                                   room="").update(room=room)
    for code, days in [("CSE 301", 1), ("CSE 303", 4)]:
        exam = Exam.objects.filter(component__section__course__code=code, component__section__term=term,
                                   component__section__number=1, component__name="Final").first()
        if not exam:
            continue
        # Preserve manual rescheduling. The fixture always uses 14:00 campus time.
        original = exam.starts_at.astimezone(CAMPUS)
        if original.hour == 14 and not original.minute and original <= now + timedelta(hours=3):
            exam.starts_at = now.replace(hour=14, minute=0, second=0, microsecond=0) + timedelta(days=days)
            exam.save(update_fields=["starts_at", "updated_at"])
        if exam.starts_at > now:
            notify(student.pk, f"revision:{exam.pk}:{exam.starts_at.timestamp()}",
                   f"{code} · Final · Open your revision plan to see topics to revisit this week.")
    room, _ = StudyRoom.objects.get_or_create(name="Demo · Atlas", defaults={"location": "Library · 1"})
    if not Reservation.objects.filter(student=student, room=room, status="CONFIRMED", starts_at__gt=now).exists():
        occupied = list(busy_times(student, now, now + timedelta(days=1)))
        blocks = student_blocks(student).filter(skipped=False, starts_at__gt=now, starts_at__lt=now + timedelta(days=1))
        occupied.extend((block.starts_at, block.starts_at + HOUR) for block in blocks)
        for hour in range(2, 24):
            start = now.replace(minute=0, second=0, microsecond=0) + hour * HOUR
            if not 8 <= start.hour <= 21 or overlaps(start, occupied):
                continue
            try:
                book_room(student.pk, room.pk, start)
                break
            except APIException:
                continue
    assess(student)
    return Response(status=204)
