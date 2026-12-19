"""Queue promotion always locks the student before the section, like registration."""
from datetime import timedelta

from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from accounts.models import User
from course_registration.services import RegistrationConflict, open_phase, validate_choice
from courses.models import Section
from automations.models import WaitEntry
from automations.notifications.inbox.services import notify


def occupied(section):
    held = WaitEntry.objects.filter(section=section, expires_at__gt=timezone.now()).count()
    return section.registration_items.count() + held


def claim_seat(student, section, offer_id):
    """Called with the section locked. The normal add endpoint also respects offers."""
    queue = WaitEntry.objects.filter(section=section)
    offer = queue.select_for_update().filter(student=student, expires_at__gt=timezone.now()).first()
    if offer_id is not None and (not offer or offer.pk != offer_id):
        raise RegistrationConflict("invalid_offer", "There is no active offer for this entry.")
    if offer:
        offer.delete()
        return
    waiting = queue.filter(expires_at=None)
    if occupied(section) + waiting.count() >= section.quota or waiting.filter(student=student).exists():
        raise RegistrationConflict("quota_full", "This section is full or a seat is reserved for the queue.")
    queue.filter(student=student).delete()


def locked_section(pk):
    return get_object_or_404(
        Section.objects.select_for_update(of=("self",)).select_related("course", "term"), pk=pk,
    )


@transaction.atomic
def join(student, section_id):
    student = User.objects.select_for_update().get(pk=student.pk)
    if not student.is_active or student.role != "STUDENT" or student.must_change_password:
        raise PermissionDenied()
    section = locked_section(section_id)
    validate_choice(student, section)
    queue = WaitEntry.objects.filter(section=section)
    queue.filter(student=student, expires_at__lte=timezone.now()).delete()
    if occupied(section) + queue.filter(expires_at=None).count() < section.quota:
        raise RegistrationConflict("seat_available", "A seat is available. Add the section directly.")
    return queue.get_or_create(student=student, section=section)[0]


@transaction.atomic
def promote(pk, student_id, section_id):
    student = User.objects.select_for_update().filter(pk=student_id).first()
    try:
        section = locked_section(section_id)
    except Http404:
        return  # The section was removed after the worker started its scan.
    queue = WaitEntry.objects.filter(section=section, expires_at=None)
    entry = queue.select_for_update().first()
    if not entry or entry.pk != pk or not student:
        return
    now = timezone.now()
    try:
        if not student.is_active or student.role != "STUDENT" or student.must_change_password:
            raise PermissionDenied()
        validate_choice(student, section)
    except (PermissionDenied, RegistrationConflict) as error:
        detail = error.detail.get("detail") if isinstance(error, RegistrationConflict) else "Account unavailable."
        notify(student_id, f"skipped:{pk}", f"{section.course.code} waitlist closed for you. {detail}")
        entry.delete()
        return
    if occupied(section) >= section.quota:
        return
    term = section.term
    end = term.registration_end if open_phase(term, now) == "registration" else term.add_drop_end
    entry.expires_at = min(now + timedelta(hours=2), end)
    entry.save(update_fields=["expires_at"])
    notify(student_id, f"offer:{pk}", f"A seat is held for you in {section}. Check the waitlist deadline.")


def advance():
    count = 0
    for pk, sid, section_id in WaitEntry.objects.values_list("pk", "student_id", "section_id").iterator():
        count += 1
        expired, _ = WaitEntry.objects.filter(pk=pk, expires_at__lte=timezone.now()).delete()
        if expired:
            notify(sid, f"expired:{pk}", "Your course seat offer expired. Check your waitlist.")
        elif WaitEntry.objects.filter(pk=pk, expires_at=None).exists():
            promote(pk, sid, section_id)
    return count
