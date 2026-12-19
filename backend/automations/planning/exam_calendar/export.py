"""A private snapshot of the same upcoming assessments shown in the app."""
from datetime import timezone

from django.http import HttpResponse
from rest_framework.decorators import api_view

from automations.planning.exam_calendar.services import agenda


def utc(value):
    return value.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def escape(text):
    return (text.replace("\\", "\\\\").replace("\r\n", "\n").replace("\r", "\n")
            .replace("\n", "\\n").replace(",", "\\,").replace(";", "\\;"))


def fold(line):
    """Each iCalendar line fits 75 UTF-8 bytes, including the continuation space."""
    chunk = ""
    for char in line:
        if len((chunk + char).encode()) > 75:
            yield chunk
            chunk = " "
        chunk += char
    yield chunk


@api_view(["GET"])
def download(request):
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//QUALT//Exam calendar//EN"]
    for item in agenda(request.user):
        title = escape(f"{item['section']} · {item['name']}")
        lines.extend([
            "BEGIN:VEVENT", f"UID:exam-{item['id']}@qualt.local", f"DTSTAMP:{utc(item['updated'])}",
            f"DTSTART:{utc(item['start'])}", f"DTEND:{utc(item['end'])}", f"SUMMARY:{title}", "END:VEVENT",
        ])
    lines.append("END:VCALENDAR")
    content = "".join(part + "\r\n" for line in lines for part in fold(line))
    return HttpResponse(content, content_type="text/calendar; charset=utf-8", headers={
        "Content-Disposition": 'attachment; filename="qualt-exams.ics"', "Cache-Control": "private, no-store",
    })
