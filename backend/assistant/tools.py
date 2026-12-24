"""Read-only tools the assistant can call.

Each tool calls an existing API view as the signed-in user. The same permission
classes, querysets and serializers as the app decide the answer, so the assistant
can never see more than the user could see on their own screens.
"""

import json

from django.urls import Resolver404, resolve
from django.utils import timezone
from langchain_core.tools import StructuredTool
from rest_framework.test import APIRequestFactory, force_authenticate

from courses.models import Term

from .app_guide import guide_text

# Keeps one tool answer small enough for the model's context window.
MAX_TOOL_CHARS = 6000

NOT_ALLOWED = "This information is not available for your role."
NOT_LOADED = "This information could not be loaded."

_factory = APIRequestFactory()


def call_api(user, path, params=None):
    """GET an /api/... path as `user` and return the response data or an error dict."""
    request = _factory.get(path, params or {})
    force_authenticate(request, user=user)
    try:
        match = resolve(path)
    except Resolver404:
        return {"error": NOT_LOADED}

    response = match.func(request, *match.args, **match.kwargs)
    if response.status_code in (401, 403):
        return {"error": NOT_ALLOWED}
    if response.status_code >= 400:
        detail = response.data.get("detail") if isinstance(response.data, dict) else None
        return {"error": str(detail) if detail else NOT_LOADED}
    return response.data


def as_text(data):
    text = json.dumps(data, ensure_ascii=False, default=str)
    if len(text) > MAX_TOOL_CHARS:
        text = text[:MAX_TOOL_CHARS] + " ...(truncated)"
    return text


def current_term_id():
    """The term whose registration opened most recently; the newest term otherwise."""
    term = (
        Term.objects.filter(registration_start__lte=timezone.now()).order_by("-registration_start").first()
        or Term.objects.order_by("-registration_start").first()
    )
    return term.pk if term else None


DAYS = {
    "tr": ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"],
    "en": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
}
SCHEDULE_WORDS = {
    "tr": {"title": "Haftalık dersler:", "clash": "Not: saatleri çakışan dersler: {}.", "retake": "tekrar dersi", "no_time": "Saati henüz belli olmayan dersler: {}",
           "pending": "Formda onay bekleyen değişiklik var; bu, son onaylanan program."},
    "en": {"title": "Classes of the week:", "clash": "Note: courses at overlapping times: {}.", "retake": "retake", "no_time": "Courses without a time yet: {}",
           "pending": "The form has changes waiting for approval; this is the last approved schedule."},
}


def schedule_text(data, language="tr"):
    """The timetable as one ready line per class.

    From the raw JSON the 8B model mixed up days and called clashing courses cancelled.
    """
    words = SCHEDULE_WORDS[language]
    lines, clashes = [words["title"]], set()
    for day in data["days"]:
        for slot in day["slots"]:
            parts = [
                f"{DAYS[language][day['weekday'] - 1]} {slot['start_time'][:5]}-{slot['end_time'][:5]}",
                f"{slot['course']['code']} {slot['course']['name']}",
                slot["room"], slot["instructor"],
                words["retake"] if slot["is_retake"] else "",
            ]
            clashes.update([slot["course"]["code"], *slot["conflicts_with"]] if slot["conflicts_with"] else [])
            lines.append("- " + ", ".join(part for part in parts if part))
    # Kept to one note at the end: next to the classes it drew all the attention.
    if clashes:
        lines.append(words["clash"].format(", ".join(sorted(clashes))))
    if data["unscheduled"]:
        lines.append(words["no_time"].format(", ".join(data["unscheduled"])))
    if data["has_pending_changes"]:
        lines.append(words["pending"])
    return "\n".join(lines)


def build_tools(user, language="tr"):
    """The tools for one request, bound to the signed-in user and the language of their screen."""

    def get_my_profile() -> str:
        """The signed-in user's own account: name, email, role, department, advisor and class year."""
        data = call_api(user, "/api/auth/me/")
        if "error" not in data:
            # The API gives record numbers; the user knows these by name.
            data = {
                **data,
                "department": user.department.name if user.department else None,
                "advisor": (user.advisor.get_full_name() or user.advisor.email) if user.advisor else None,
            }
        return as_text(data)

    def list_announcements(channel: str = "official") -> str:
        """Latest published announcements.

        channel: "official" for school announcements, "student" for the student board.
        """
        if channel not in ("official", "student"):
            channel = "official"
        return as_text(call_api(user, f"/api/announcements/{channel}/"))

    def list_terms() -> str:
        """All academic terms with their ids, year, season and registration dates."""
        return as_text(call_api(user, "/api/courses/terms/"))

    def get_my_schedule(term_id: int | None = None) -> str:
        """Students only: weekly class timetable. Leave term_id empty for the current term."""
        term_id = term_id or current_term_id()
        if term_id is None:
            return as_text({"error": "No term has been created yet."})
        data = call_api(user, "/api/registration/schedule/", {"term": term_id})
        return as_text(data) if "error" in data else schedule_text(data, language)

    def get_my_grades(term_id: int | None = None) -> str:
        """Students only: published grades and course averages. Leave term_id empty for every term."""
        params = {"term": term_id} if term_id else {}
        return as_text(call_api(user, "/api/grades/mine/", params))

    def get_my_progress() -> str:
        """Students only: own academic warnings and the published assessments behind them."""
        if user.role != "STUDENT":
            return as_text({"error": NOT_ALLOWED})
        return as_text(call_api(user, "/api/automations/progress/"))

    def get_my_teaching_sections(term_id: int | None = None) -> str:
        """Instructors and department heads only: the course sections they teach."""
        params = {"term": term_id} if term_id else {}
        return as_text(call_api(user, "/api/courses/my-sections/", params))

    def get_app_guide(topic: str) -> str:
        """How the QUALT app works. Call it before answering any how/where/can-I question about the app.

        topic: one of "pages", "account", "registration", "grades", "outcomes",
        "library", "announcements", "feedback", "management", "automation_center", "not_in_app".
        The topics contain click-by-click steps with the exact menu and button names.
        """
        return guide_text(topic, user.role, language)

    functions = (
        get_app_guide,
        get_my_profile,
        list_announcements,
        list_terms,
        get_my_schedule,
        get_my_grades,
        get_my_progress,
        get_my_teaching_sections,
    )
    return [StructuredTool.from_function(function) for function in functions]
