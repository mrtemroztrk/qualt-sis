from django.core.management.base import BaseCommand

from automations.jobs import JOBS, run_once


class Command(BaseCommand):
    help = "Run the regular checks once, or select a single job including the weekly digest."

    def add_arguments(self, parser):
        parser.add_argument("--job", choices=list(JOBS))

    def handle(self, *args, **options):
        selected = options["job"]
        for key, (label, interval, _) in JOBS.items():
            if key == selected or (not selected and interval):
                run = run_once(key)
                self.stdout.write(f"{label} · run {run.pk}" if run else f"{label} · already active")
