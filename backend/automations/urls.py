from django.urls import path

from .academic.early_warning import views as progress
from .academic.revision_planner import views as revision
from .notifications.inbox import views as inbox
from .notifications.weekly_digest import views as digest
from .operations.history import views as runs
from .planning.exam_calendar import export, views as calendar
from .planning.exam_conflicts import views as conflicts
from .planning.registration_tracker import views as advising
from .planning.study_plan import demo, views as study
from .planning.waitlist import views as waitlist
from .quality.academic_checks import views as checks
from .quality.accreditation_reports import views as reports
from .quality.curriculum_matrix import views as matrix
from .teaching.syllabus_import import views as syllabus

app_name = "automations"
urlpatterns = [
    path("inbox/", inbox.inbox),
    path("study/demo/", demo.refresh),
    path("study/", study.plan),
    path("study/<int:pk>/", study.remove),
    path("digest/", digest.digest),
    path("matrix/", matrix.coverage),
    path("runs/", runs.history),
    path("runs/<slug:key>/", runs.start),
    path("progress/", progress.progress),
    path("policies/", checks.policies),
    path("sections/", reports.sections),
    path("sections/<int:pk>/", reports.detail),
    path("sections/<int:pk>/report/<str:extension>/", reports.report),
    path("sections/<int:pk>/syllabus/preview/", syllabus.preview),
    path("sections/<int:pk>/syllabus/apply/", syllabus.confirm),
    path("exams/<int:pk>/", conflicts.schedule),
    path("calendar/", calendar.calendar),
    path("calendar/download/", export.download),
    path("advising/", advising.tracker),
    path("revision/", revision.plan),
    path("waitlist/", waitlist.queue),
    path("waitlist/<int:pk>/", waitlist.offer),
]
