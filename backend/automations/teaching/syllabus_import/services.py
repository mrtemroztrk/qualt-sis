"""Extract a reviewable draft. A separate, permission-checked request applies it."""
import re
from io import BytesIO

from django.db import transaction
from django.shortcuts import get_object_or_404
from pypdf import PdfReader
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError

from courses.models import Section
from grades.serializers import GradingComponentSerializer
from grades.services import save_component
from learning_outcomes.serializers import LearningOutcomeSerializer
from learning_outcomes.services import set_program_links
from program_outcomes.models import ProgramOutcome
from automations.access import manages_outcomes, teaches
from automations.models import Week

KINDS = {"midterm": "MIDTERM", "vize": "MIDTERM", "final": "FINAL", "project": "PROJECT",
         "proje": "PROJECT", "quiz": "QUIZ", "assignment": "ASSIGNMENT", "ödev": "ASSIGNMENT"}


def read_pdf(upload):
    if not upload or upload.size > 3_000_000:
        raise ValidationError("Upload a text PDF of up to 3 MB.")
    try:
        reader = PdfReader(BytesIO(upload.read()))
        if reader.is_encrypted or len(reader.pages) > 30:
            raise ValueError()
        text = "\n".join(p.extract_text() for p in reader.pages)
        if not text.strip() or len(text) > 100000:
            raise ValueError()
        return text
    except Exception as error:
        raise ValidationError("Use an unencrypted, searchable PDF of up to 30 pages.") from error


def keywords(text):
    return {w for w in re.findall(r"\w{4,}", text.lower()) if w not in {"with", "will", "from", "able", "using"}}


def preview(text, section):
    programs = ProgramOutcome.objects.filter(is_active=True, department__isnull=False).select_related("department")
    if section.course.department_id:
        programs = programs.filter(department_id=section.course.department_id)
    choices = [{"id": po.pk, "label": f"{po.department.code} {po.code} · {po.title}",
                "words": keywords(po.title + " " + po.description)} for po in programs]
    outcomes, components, weeks, warnings = [], [], [], []
    for line in text.splitlines():
        line = line.strip()
        lo = re.match(r"^(?:LO|CLO|ÖÇ)\s*(\d+)\s*[:.)-]?\s*(.+)$", line, re.I)
        week = re.match(r"^(?:Week|Hafta)\s*(\d+)\s*[:.)-]?\s*(.+)$", line, re.I)
        part = re.match(r"^(midterm|vize|final|project|proje|assignment|ödev|quiz)\b(.*?)\s*(?:%\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*%)\s*$", line, re.I)
        if lo:
            title = lo[2].strip()
            best = max(choices, key=lambda p: len(p["words"] & keywords(title)), default=None)
            suggestion = best["id"] if best and best["words"] & keywords(title) else None
            outcomes.append({"code": "LO" + lo[1], "title": title, "program": suggestion, "weight": 100})
        elif week:
            weeks.append({"number": int(week[1]), "topic": week[2]})
        elif part:
            components.append({"name": (part[1] + part[2]).strip(" :-"), "kind": KINDS[part[1].lower()],
                               "weight": (part[3] or part[4]).replace(",", ".")})
    for name, rows in [("outcomes", outcomes), ("assessments", components), ("weeks", weeks)]:
        if not rows:
            warnings.append(f"No {name} found.")
    if sum(float(c["weight"]) for c in components) != 100:
        warnings.append("Review assessment weights. They must add up to 100%.")
    if any(not row["program"] for row in outcomes):
        warnings.append("Some LOs have no suggested PO. Check their links.")
    return {"outcomes": outcomes, "components": components, "weeks": weeks, "warnings": warnings,
            "programs": [{"id": p["id"], "label": p["label"]} for p in choices]}


class Topic(serializers.Serializer):
    number = serializers.IntegerField(min_value=1, max_value=52)
    topic = serializers.CharField(max_length=300)


class Outcome(serializers.Serializer):
    code = serializers.RegexField(r"^LO[1-9][0-9]*$", max_length=16)
    title = serializers.CharField(max_length=200)
    program = serializers.IntegerField(min_value=1, allow_null=True, default=None)
    weight = serializers.IntegerField(min_value=1, max_value=100, default=100)


class Draft(serializers.Serializer):
    outcomes = Outcome(many=True, max_length=100, default=list)
    weeks = Topic(many=True, max_length=52, default=list)
    components = serializers.ListField(child=serializers.DictField(), max_length=50, default=list)


@transaction.atomic
def apply(user, pk, data):
    section = get_object_or_404(Section.objects.select_for_update(), pk=pk)
    owner, teacher = manages_outcomes(user, section), teaches(user, section)
    if not (owner or teacher):
        raise PermissionDenied()
    draft = Draft(data=data)
    draft.is_valid(raise_exception=True)
    values = draft.validated_data
    if not any(values.values()):
        raise ValidationError("Select at least one item.")
    if values["components"] and not teacher:
        raise PermissionDenied("Only the assigned instructor can create assessments.")
    if values["outcomes"] and not owner:
        raise PermissionDenied("The department head or administrator must confirm course outcomes.")
    if values["outcomes"]:
        from courses.models import Course
        Course.objects.select_for_update().get(pk=section.course_id)
    for row in values["outcomes"]:
        serializer = LearningOutcomeSerializer(data={
            "code": row["code"], "title": row["title"], "description": row["title"],
        }, context={"course": section.course})
        serializer.is_valid(raise_exception=True)
        outcome = serializer.save(course=section.course)
        if row["program"]:
            set_program_links(outcome, [{"program_outcome": row["program"], "weight": row["weight"]}])
    for row in values["components"]:
        serializer = GradingComponentSerializer(data=row, context={"section": section})
        serializer.is_valid(raise_exception=True)
        save_component(serializer, section)
    if values["components"] and sum(c.weight for c in section.grading_components.all()) != 100:
        raise ValidationError("The final assessment total must be 100%.")
    for row in values["weeks"]:
        if Week.objects.filter(section=section, number=row["number"]).exists():
            raise ValidationError("A topic already exists for this week.")
        Week.objects.create(section=section, **row)
    return {key: len(rows) for key, rows in values.items()}
