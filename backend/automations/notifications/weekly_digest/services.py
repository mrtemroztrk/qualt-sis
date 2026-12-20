"""One Monday inbox summary and a live view of the remaining campus week."""
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

from accounts.models import User
from library_reservations.models import Reservation
from automations.models import WaitEntry
from automations.planning.study_plan.services import classes, HOUR, student_blocks
from automations.notifications.inbox.services import notify
from automations.planning.exam_calendar.services import upcoming
from automations.planning.registration_tracker.services import active_forms, deadline

ISTANBUL = ZoneInfo("Europe/Istanbul")
ROLES = ("STUDENT", "INSTRUCTOR", "HEAD")


def week(now):
    local = now.astimezone(ISTANBUL)
    monday = local.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=local.weekday())
    return monday, monday + timedelta(days=7)


def summary(user, now, rolling=False):
    start, end = week(now)
    local = now.astimezone(ISTANBUL)
    if rolling:
        start = local.replace(hour=0, minute=0, second=0, microsecond=0)
        end = start + timedelta(days=7)
    items = []
    for exam in upcoming(user).filter(starts_at__lt=end):
        part = exam.component
        items.append({"time": exam.starts_at, "end": exam.starts_at + timedelta(minutes=exam.minutes), "title": f"{part.section.course.code} · {part.name}", "tool": "calendar"})
    forms = active_forms(now)
    if user.role == "STUDENT":
        items.extend(classes(user, local, end))
        for block in student_blocks(user).filter(skipped=False, starts_at__gt=now - HOUR, starts_at__lt=end):
            items.append({"time": block.starts_at, "end": block.starts_at + HOUR, "title": block.topic, "tool": "study"})
        for row in Reservation.objects.filter(
            student=user, status="CONFIRMED", starts_at__gt=now - HOUR, starts_at__lt=end,
        ).select_related("room"):
            items.append({"time": row.starts_at, "end": row.ends_at, "title": f"Library · {row.room.name}", "tool": "library"})
        for entry in WaitEntry.objects.filter(
            student=user, expires_at__gt=now, expires_at__lt=end,
        ).select_related("section__course"):
            items.append({"time": entry.expires_at, "title": f"{entry.section.course.code} · Seat offer expires", "tool": "queue"})
        for form in forms.filter(student=user, status__in=["DRAFT", "RETURNED"]):
            closing = deadline(form, now)
            if now < closing < end:
                items.append({"time": closing, "title": f"{form.term} · Registration closes", "tool": "advising"})
        pending = 0
    else:
        pending = forms.filter(student__advisor=user, status="SUBMITTED").count()
    items.sort(key=lambda item: item["time"])
    return {"start": start.date(), "end": (end - timedelta(days=1)).date(), "items": items, "pending": pending}


def deliver():
    now = timezone.now()
    count = 0
    for user in User.objects.filter(is_active=True, role__in=ROLES).iterator():
        data = summary(user, now)
        count += 1
        if data["items"] or data["pending"]:
            size = len(data["items"])
            message = f"This week · {size} upcoming event{'s' if size != 1 else ''}"
            if data["pending"]:
                message += f" · {data['pending']} pending review{'s' if data['pending'] != 1 else ''}"
            notify(user.pk, f"digest:{data['start']}", message + ". Open your weekly digest.")
    return count
