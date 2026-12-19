from django.core.management.base import BaseCommand

from automations.jobs import academic, tick


class Command(BaseCommand):
    help = "Run waitlists, advising, reminders, progress, reports and revision planning once without a broker."

    def handle(self, *args, **options):
        tick.run()
        academic.run()
        self.stdout.write(self.style.SUCCESS("Automation cycle complete."))
