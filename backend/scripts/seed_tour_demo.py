"""Initialize only the empty, isolated database from compose.demo.yml."""
from datetime import timedelta
from pathlib import Path
from runpy import run_path

from django.conf import settings
from django.core.management import call_command
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from automations.models import Exam, Week
from course_registration.management.commands.seed_course_demo import DEMO_PASSWORD
from course_registration.models import CompletedCourse, Registration, RegistrationItem
from courses.models import Course, Section
from grades.models import Grade, GradingComponent
from learning_outcomes.models import ComponentOutcome, LearningOutcome, OutcomeLink
from program_outcomes.models import ProgramOutcome


@transaction.atomic
def initialize():
    if not settings.DEBUG or settings.DATABASES["default"]["NAME"] != "qualt_tour":
        raise RuntimeError("Use the isolated tour database only.")
    if User.objects.exists():
        print("Existing accounts found. Keeping all demo data as is.")
        return

    call_command("seed_course_demo")
    run_path(str(Path(settings.BASE_DIR) / "scripts/seed_demo_features.py"))
    teacher = User.objects.get(email="cengiz.riva@obs.test")
    email = "demo.student@obs.test"
    student = User.objects.create_user(
        username=email, email=email, password=DEMO_PASSWORD, role="STUDENT",
        first_name="Deniz", last_name="Aras", class_year=3, student_no="DEMO-3003",
        advisor=teacher, department=teacher.department, must_change_password=False,
    )
    CompletedCourse.objects.create(student=student, course=Course.objects.get(code="CSE 101"))
    sections = [Section.objects.get(course__code=code) for code in ("CSE 301", "CSE 303", "CSE 305", "UNI 102")]
    now = timezone.now()
    term = sections[0].term
    term.teaching_start = now.date() - timedelta(days=42)
    term.teaching_end = now.date() + timedelta(days=42)
    term.save(update_fields=["teaching_start", "teaching_end"])
    form = Registration.objects.create(
        student=student, term=sections[0].term, status=Registration.Status.APPROVED,
        submitted_at=now, decided_at=now, last_approved_at=now, decided_by=teacher,
        approved_items=[{"section": section.pk, "is_retake": False} for section in sections],
    )
    for section in sections:
        RegistrationItem.objects.create(registration=form, section=section)

    # Two published assessments explain the scores shown in the revision plan.
    for section, days, topics, scores in [
        (sections[0], 1, ["Compare cache eviction policies", "Estimate pipeline stalls"], [48, 86]),
        (sections[1], 4, ["Trace process scheduling", "Detect a circular wait"], [78, 92]),
    ]:
        final = GradingComponent.objects.create(
            section=section, kind="FINAL", name="Final", weight=40, display_order=3,
        )
        Exam.objects.create(component=final, starts_at=(now + timedelta(days=days)).replace(
            hour=11, minute=0, second=0, microsecond=0), minutes=90)
        for index, (title, score) in enumerate(zip(topics, scores), start=1):
            Week.objects.create(section=section, number=index, topic=title)
            outcome = LearningOutcome.objects.create(
                course=section.course, code=f"LO{index}", title=title, description=title, display_order=index,
            )
            program = ProgramOutcome.objects.get(department=teacher.department, code=f"PO{index}")
            OutcomeLink.objects.create(learning_outcome=outcome, program_outcome=program, weight=100)
            kind = "MIDTERM" if index == 1 else "PROJECT"
            component = GradingComponent.objects.create(
                section=section, kind=kind, name=kind.title(), weight=30, published_at=now, display_order=index,
            )
            Grade.objects.create(component=component, student=student, entered_by=teacher, score=score)
            ComponentOutcome.objects.create(component=component, learning_outcome=outcome, weight=100)
            ComponentOutcome.objects.create(component=final, learning_outcome=outcome, weight=50)
    print(f"Walkthrough ready for {email}.")


initialize()
