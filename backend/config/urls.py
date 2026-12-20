from django.contrib import admin
from django.urls import path, include, re_path
from .views import campus_index, frontend_asset

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/program-outcomes/", include("program_outcomes.urls")),
    path("api/announcements/", include("announcements.urls")),
    path("api/library/", include("library_reservations.urls")),
    path("api/feedback/", include("student_feedback.urls")),
    path("api/departments/", include("departments.urls")),
    path("api/courses/", include("courses.urls")),
    path("api/registration/", include("course_registration.urls")),
    path("api/grades/", include("grades.urls")),
    path("api/learning-outcomes/", include("learning_outcomes.urls")),
    path("api/assistant/", include("assistant.urls")),
    path("api/automations/", include("automations.urls")),
    # React build: JS/CSS files, then every other page URL returns index.html
    # so React Router can show the right screen after a page refresh.
    re_path(r"^assets/(?P<path>.+)$", frontend_asset, name="frontend_asset"),
    re_path(r"^(?!(?:api|admin|assets|static)(?:/|$)).*$", campus_index, name="campus_index"),
]
