"""Follow registration decisions without modifying forms or approving on anyone's behalf."""
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from course_registration.models import Registration
from course_registration.services import open_phase
from .notifications import notify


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
    now = timezone.now()
    for form in active_forms(now).filter(status="SUBMITTED", submitted_at__isnull=False).iterator():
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
        action = "approved. Check your schedule." if form.status == "APPROVED" else "returned. Read the advisor note."
        notify(form.student_id, f"decision:{form.pk}:{form.decided_at.timestamp()}:{form.status}",
               f"{form.term} · Your registration was {action}")


@api_view(["GET"])
def tracker(request):
    now = timezone.now()
    user = request.user
    forms = active_forms(now)
    if user.role == "STUDENT":
        forms = forms.filter(student=user)
    elif user.role in ("INSTRUCTOR", "HEAD"):
        forms = forms.filter(student__advisor=user, status="SUBMITTED")
    else:
        raise PermissionDenied()
    rows = []
    for form in forms:
        end = deadline(form, now)
        waiting = form.status == "SUBMITTED" and form.submitted_at is not None
        rows.append({
            "id": form.pk, "term": str(form.term), "status": form.status, "deadline": end,
            "student": form.student.student_no or form.student.email,
            "submitted": form.submitted_at if waiting else None,
            "urgent": end - now <= timedelta(hours=24) or (waiting and now - form.submitted_at >= timedelta(hours=24)),
            "note": form.advisor_note if form.status == "RETURNED" else "",
            "has_advisor": bool(form.student.advisor_id),
        })
    rows.sort(key=lambda row: (not row["urgent"], row["deadline"], row["submitted"] or now))
    return Response(rows)
