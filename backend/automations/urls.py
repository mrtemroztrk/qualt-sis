from django.urls import path
from . import advising, calendar_export, exams, revision, views

app_name = "automations"
urlpatterns = [
    path("inbox/", views.inbox),
    path("progress/", views.progress),
    path("policies/", views.policies),
    path("sections/", views.sections),
    path("sections/<int:pk>/", views.detail),
    path("sections/<int:pk>/report/<str:extension>/", views.report),
    path("sections/<int:pk>/syllabus/preview/", views.preview),
    path("sections/<int:pk>/syllabus/apply/", views.confirm),
    path("exams/<int:pk>/", exams.schedule),
    path("calendar/", exams.calendar),
    path("calendar/download/", calendar_export.download),
    path("advising/", advising.tracker),
    path("revision/", revision.plan),
    path("waitlist/", views.queue),
    path("waitlist/<int:pk>/", views.offer),
]
