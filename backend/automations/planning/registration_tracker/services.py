"""Follow registration decisions without modifying forms or approving on anyone's behalf."""
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from course_registration.models import Registration
from course_registration.services import open_phase
from automations.notifications.inbox.services import notify


def active_forms(now):
    active = Q(term__registration_start__lte=now, term__registration_end__gt=now) | Q(
        term__add_drop_start__lte=now, term__add_drop_end__gt=now,
    )
    return Registration.objects.filter(
        active | Q(status="SUBMITTED"), student__role="STUDENT", student__is_active=True,
    ).select_related("term", "student", "student__advisor")


def deadline(form, now):
    when = form.submitted_at if form.status == "SUBMITTED" and form.submitted_at else now
    if open_phase(form.term, when) == "registration":
        return form.term.registration_end
    return form.term.add_drop_end


def follow_up():
    count = 0
    now = timezone.now()
    for form in active_forms(now).filter(status="SUBMITTED", submitted_at__isnull=False).iterator():
        count += 1
        term = form.term
        advisor = form.student.advisor
        if not advisor or advisor.role not in ("INSTRUCTOR", "HEAD") or not advisor.is_active:
            continue
        key = f"review:{form.pk}:{form.submitted_at.timestamp()}"
        urgent = deadline(form, now) - now <= timedelta(hours=24)
        if urgent or form.submitted_at <= now - timedelta(hours=24):
            notify(advisor.pk, key + ":due", f"{term} · A pending form needs attention. Open Advisor review.")
        else:
            notify(advisor.pk, key, f"{term} · A new form is ready in Advisor review.")

    # An advisor can decide after the student registration window closes.
    decisions = Registration.objects.filter(
        status__in=["APPROVED", "RETURNED"], decided_at__gte=now - timedelta(days=1),
        student__role="STUDENT", student__is_active=True,
    ).select_related("term")
    for form in decisions.iterator():
        count += 1
        action = "approved. Check your schedule." if form.status == "APPROVED" else "returned. Read the advisor note."
        notify(form.student_id, f"decision:{form.pk}:{form.decided_at.timestamp()}:{form.status}",
               f"{form.term} · Your registration was {action}")
    return count
