from django.db import transaction
from django.db.models import Count, F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.permissions import IsStudent
from course_registration.services import add_section
from courses.models import Section
from automations.models import WaitEntry
from .services import join


@api_view(["GET", "POST"])
@permission_classes([IsStudent])
def queue(request):
    if request.method == "POST":
        pk = serializers.IntegerField(min_value=1).run_validation(request.data.get("section") if isinstance(request.data, dict) else None)
        return Response({"id": join(request.user, pk).pk})
    now = timezone.now()
    entries = WaitEntry.objects.filter(student=request.user).select_related("section__course", "section__term")
    active = Q(term__registration_start__lte=now, term__registration_end__gt=now) | Q(
        term__add_drop_start__lte=now, term__add_drop_end__gt=now,
    )
    available = Section.objects.filter(active, course__is_active=True).exclude(
        registration_items__registration__student=request.user,
    ).select_related("course", "term")
    available = available.annotate(taken=Count("registration_items", distinct=True),
                                   queued=Count("waitentry", distinct=True, filter=Q(waitentry__expires_at__gt=now) |
                                                Q(waitentry__expires_at=None))).filter(quota__lte=F("taken") + F("queued"))
    return Response({
        "sections": [{"id": s.pk, "name": str(s)} for s in available.exclude(pk__in=entries.values("section"))],
        "entries": [{"id": e.pk, "name": str(e.section), "expires_at": e.expires_at,
                     "ahead": WaitEntry.objects.filter(section=e.section, pk__lt=e.pk, expires_at=None).count()}
                    for e in entries],
    })


@api_view(["POST", "DELETE"])
@permission_classes([IsStudent])
@transaction.atomic
def offer(request, pk):
    entry = get_object_or_404(WaitEntry, pk=pk, student=request.user)
    if request.method == "DELETE":
        entry.delete()
    else:
        add_section(request.user.pk, entry.section_id, offer_id=entry.pk)
    return Response(status=204)
