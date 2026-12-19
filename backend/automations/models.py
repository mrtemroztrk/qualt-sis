"""Only automation state lives here. The academic apps own the source data."""

from django.conf import settings
from django.db import models

USER = settings.AUTH_USER_MODEL


class JobRun(models.Model):
    job = models.CharField(max_length=24)
    source = models.CharField(max_length=16)
    requested_by = models.ForeignKey(USER, null=True, on_delete=models.SET_NULL)
    status = models.CharField(max_length=12, default="queued")
    queued_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True)
    finished_at = models.DateTimeField(null=True)
    processed = models.PositiveIntegerField(default=0)
    notices = models.PositiveIntegerField(default=0)
    error = models.CharField(max_length=180, blank=True)

    class Meta:
        ordering = ["-id"]
        constraints = [models.UniqueConstraint(
            fields=["job"], condition=models.Q(status__in=["queued", "running"]), name="one_active_automation_job",
        )]


class Policy(models.Model):
    department = models.OneToOneField("departments.Department", on_delete=models.CASCADE)
    risk = models.PositiveSmallIntegerField(default=50)
    target = models.PositiveSmallIntegerField(default=70)
    minimum = models.PositiveSmallIntegerField(default=2)


class Progress(models.Model):
    student = models.ForeignKey(USER, on_delete=models.CASCADE)
    outcome = models.ForeignKey("program_outcomes.ProgramOutcome", on_delete=models.CASCADE)
    score = models.FloatField(null=True)
    previous = models.FloatField(null=True)
    status = models.CharField(max_length=16)
    evidence = models.JSONField(default=list)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["student", "outcome"], name="one_progress_per_po")]


class Notification(models.Model):
    run = models.ForeignKey(JobRun, null=True, on_delete=models.SET_NULL)
    recipient = models.ForeignKey(USER, on_delete=models.CASCADE)
    event = models.CharField(max_length=180)
    message = models.CharField(max_length=400)
    created_at = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)

    class Meta:
        ordering = ["-id"]
        constraints = [models.UniqueConstraint(fields=["recipient", "event"], name="one_notice_per_event")]


class Report(models.Model):
    section = models.OneToOneField("courses.Section", on_delete=models.CASCADE)
    data = models.JSONField()
    updated_at = models.DateTimeField(auto_now=True)


class Exam(models.Model):
    component = models.OneToOneField("grades.GradingComponent", on_delete=models.CASCADE)
    starts_at = models.DateTimeField()
    minutes = models.PositiveSmallIntegerField(default=60)
    updated_at = models.DateTimeField(auto_now=True)


class Week(models.Model):
    section = models.ForeignKey("courses.Section", on_delete=models.CASCADE)
    number = models.PositiveSmallIntegerField()
    topic = models.CharField(max_length=300)

    class Meta:
        ordering = ["number"]
        constraints = [models.UniqueConstraint(fields=["section", "number"], name="one_topic_per_week")]


class WaitEntry(models.Model):
    section = models.ForeignKey("courses.Section", on_delete=models.CASCADE)
    student = models.ForeignKey(USER, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    # Null means waiting. A dated entry holds a seat until this instant.
    expires_at = models.DateTimeField(null=True)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["section", "student"], name="one_queue_position")]


class StudyPreference(models.Model):
    student = models.OneToOneField(USER, on_delete=models.CASCADE)
    start_hour = models.PositiveSmallIntegerField(default=9)
    end_hour = models.PositiveSmallIntegerField(default=21)


class StudyBlock(models.Model):
    student = models.ForeignKey(USER, on_delete=models.CASCADE)
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE)
    topic = models.CharField(max_length=240)
    starts_at = models.DateTimeField()
    skipped = models.BooleanField(default=False)

    class Meta:
        ordering = ["starts_at"]
        constraints = [
            models.UniqueConstraint(fields=["student", "exam", "starts_at"], name="unique_study_decision"),
        ]
