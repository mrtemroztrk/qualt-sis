"""Build suggestions from real free hours. Only a student can confirm a block."""
from collections import Counter
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.db.models import Q
from django.utils import timezone

from automations.academic.revision_planner.services import groups, review_rows
from automations.models import Exam, StudyBlock, StudyPreference
from automations.notifications.inbox.services import notify
from automations.planning.exam_calendar.services import upcoming
from course_registration.models import Registration
from courses.models import MeetingTime
from grades.services import student_section_ids
from library_reservations.models import Reservation

CAMPUS = ZoneInfo("Europe/Istanbul")
HOUR = timedelta(hours=1)


def classes(user, now, end, include_undated=False):
    active = Q(term__teaching_start__lte=end.date(), term__teaching_end__gte=now.date())
    if include_undated:
        # Avoid suggesting a class hour even if teaching dates are not available for the agenda yet.
        active |= Q(term__teaching_start__isnull=True, term__teaching_end__isnull=True)
    forms = Registration.objects.filter(active, student=user)
    ids = [item["section"] for items in forms.values_list("approved_items", flat=True) for item in items]
    meetings = MeetingTime.objects.filter(section_id__in=ids).select_related("section__term", "section__course")
    for meeting in meetings:
        term = meeting.section.term
        day = max(now.date(), term.teaching_start or now.date())
        day += timedelta(days=(meeting.weekday - day.isoweekday()) % 7)
        while day <= min(term.teaching_end or end.date(), end.date()):
            start = datetime.combine(day, meeting.start_time, CAMPUS)
            finish = datetime.combine(day, meeting.end_time, CAMPUS)
            if finish > now and start < end:
                yield {"time": start, "end": finish, "tool": "schedule", "room": meeting.room,
                       "title": str(meeting.section.course), "term": term.pk}
            day += timedelta(days=7)


def busy_times(user, now, end):
    for event in classes(user, now, end, include_undated=True):
        yield event["time"], event["end"]
    for exam in Exam.objects.filter(component__section_id__in=student_section_ids(user),
                                    starts_at__gt=now - timedelta(hours=6), starts_at__lt=end):
        yield exam.starts_at, exam.starts_at + timedelta(minutes=exam.minutes)
    for row in Reservation.objects.filter(student=user, status="CONFIRMED", starts_at__gt=now - HOUR,
                                           starts_at__lt=end):
        yield row.starts_at, row.ends_at


def overlaps(start, occupied):
    return any(start < right and start + HOUR > left for left, right in occupied)


def preference(user):
    return StudyPreference.objects.filter(student=user).first() or StudyPreference(student=user)


def student_blocks(user):
    return StudyBlock.objects.filter(student=user, exam__component__section_id__in=student_section_ids(user))


def build(user):
    now = timezone.now().astimezone(CAMPUS)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    end = today + timedelta(days=7)
    hours = preference(user)
    busy = list(busy_times(user, now, end))
    daily = Counter()
    accepted, skipped, blocks = set(), set(), []
    for block in student_blocks(user).filter(starts_at__gte=today, starts_at__lt=end).select_related(
            "exam__component__section__course"):
        start = block.starts_at.astimezone(CAMPUS)
        if block.skipped:
            skipped.add((block.exam_id, start.date()))
            continue
        daily[start.date()] += 1
        if start + HOUR <= now:
            continue
        conflict = overlaps(start, busy) or start + HOUR > block.exam.starts_at
        blocks.append({"id": block.pk, "exam": block.exam_id, "start": start, "topic": block.topic,
                       "course": block.exam.component.section.course.code, "conflict": conflict})
        if not conflict:
            accepted.add(block.exam_id)
        busy.append((start, start + HOUR))

    proposals = []
    exams = upcoming(user).filter(starts_at__lte=now + timedelta(days=7))
    for exam, target, _, scores in groups(exams, user):
        if exam.pk in accepted:
            continue
        topics = review_rows(exam, scores, target, user.pk)
        if not topics:
            continue
        topic = topics[0]
        replace = next((b["id"] for b in blocks if b["exam"] == exam.pk and b["conflict"]), None)
        choices = []
        for days in range(7):
            day = today + timedelta(days=days)
            if (exam.pk, day.date()) in skipped:
                continue
            replaced_today = any(b["id"] == replace and b["start"].date() == day.date() for b in blocks)
            if daily[day.date()] - int(replaced_today) >= 2:
                continue
            for hour in range(hours.start_hour, hours.end_hour):
                start = day + timedelta(hours=hour)
                if now < start and start + HOUR <= exam.starts_at and not overlaps(start, busy):
                    choices.append(start)
            if choices:
                break
        if choices:
            proposals.append({"exam": exam.pk, "course": exam.component.section.course.code,
                              "assessment": exam.component.name, "deadline": exam.starts_at,
                              "topic": topic["title"], "score": topic["score"], "target": target,
                              "options": choices, "replace": replace})
            daily[choices[0].date()] += 1
            busy.append((choices[0], choices[0] + HOUR))
    return {"start_hour": hours.start_hour, "end_hour": hours.end_hour, "blocks": blocks,
            "proposals": proposals}


def remind(now):
    count = 0
    for block in StudyBlock.objects.filter(skipped=False, starts_at__gt=now, starts_at__lte=now + timedelta(days=7),
                                          student__is_active=True).select_related("student", "exam__component"):
        if block.exam.component.section_id not in student_section_ids(block.student):
            continue
        local = block.starts_at.astimezone(CAMPUS)
        occupied = busy_times(block.student, local, local + HOUR)
        if overlaps(local, occupied) or local + HOUR > block.exam.starts_at:
            notify(block.student_id, f"study-conflict:{block.pk}", "Your study time conflicts with another event.")
        elif block.starts_at <= now + timedelta(minutes=30):
            notify(block.student_id, f"study:{block.pk}", "Your study session starts within 30 minutes.")
        count += 1
    return count
