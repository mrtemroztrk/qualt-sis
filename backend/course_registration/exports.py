"""Files use the same approved meetings as the student's schedule page."""
from datetime import date, datetime, time, timedelta
from io import BytesIO
from xml.sax.saxutils import escape as xml_escape
from zoneinfo import ZoneInfo

from django.http import HttpResponse
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from automations.planning.exam_calendar.export import escape, fold, utc

CAMPUS = ZoneInfo("Europe/Istanbul")
DAYS = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]


def calendar(data, term, params):
    start, end = term.teaching_start, term.teaching_end
    if not start or not end:
        try:
            start, end = (date.fromisoformat(params.get(key, "")) for key in ("start", "end"))
        except ValueError:
            raise ValidationError("Choose the first and last teaching days.")
    if end < start or (end - start).days > 366:
        raise ValidationError("Choose a valid teaching period of up to one year.")

    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//QUALT//Weekly schedule//EN"]
    stamp = utc(timezone.now())
    for day in data["days"]:
        first = start + timedelta(days=(day["weekday"] - start.isoweekday()) % 7)
        if first > end:
            continue
        count = (end - first).days // 7 + 1
        for slot in day["slots"]:
            def at(key):
                return utc(datetime.combine(first, time.fromisoformat(slot[key]), CAMPUS))
            course = slot["course"]
            lines.extend([
                "BEGIN:VEVENT", f"UID:class-{term.pk}-{slot['meeting_id']}@qualt.local",
                f"DTSTAMP:{stamp}", f"DTSTART:{at('start_time')}", f"DTEND:{at('end_time')}",
                f"RRULE:FREQ=WEEKLY;COUNT={count}",
                "SUMMARY:" + escape(course["code"] + " · " + course["name"]),
                "LOCATION:" + escape(slot["room"] or ""),
                "DESCRIPTION:" + escape(slot["instructor"] or ""), "END:VEVENT",
            ])
    if "BEGIN:VEVENT" not in lines:
        raise ValidationError("No classes in this date range.")
    lines.append("END:VCALENDAR")
    return "".join(part + "\r\n" for line in lines for part in fold(line))


def pdf(data, term, tr):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Table, TableStyle, Spacer

    pdfmetrics.registerFont(TTFont("Campus", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=landscape(A4), topMargin=34, bottomMargin=34,
                            leftMargin=36, rightMargin=36)
    def text(value, size=10, color="#203655"):
        return Paragraph(xml_escape(value), ParagraphStyle("text", fontName="Campus",
                         fontSize=size, leading=size * 1.4, textColor=colors.HexColor(color)))

    title = "Haftalık ders programı" if tr else "Weekly schedule"
    season = {"FALL": "Güz", "SPRING": "Bahar", "SUMMER": "Yaz"}[term.season] if tr else term.get_season_display()
    blocks = [text(f"QUALT    /    {term.year} {season}    ·    Europe/Istanbul", 11, "#10756e"),
              Spacer(1, 8), text(title, 21), Spacer(1, 18)]
    labels = (["Gün", "Saat", "Ders", "Derslik", "Öğretim elemanı", "Notlar"] if tr else
              ["Day", "Time", "Course", "Room", "Instructor", "Notes"])
    rows = [[text(label, 10, "#ffffff") for label in labels]]
    for day in data["days"]:
        for slot in day["slots"]:
            notes = []
            if slot["is_retake"]:
                notes.append("Tekrar" if tr else "Retake")
            if slot["conflicts_with"]:
                notes.append(("Çakışma · " if tr else "Conflict · ") + ", ".join(slot["conflicts_with"]))
            rows.append([text(value) for value in (
                DAYS[day["weekday"]] if tr else day["name"],
                slot["start_time"][:5] + "–" + slot["end_time"][:5],
                slot["course"]["code"] + " · " + slot["course"]["name"],
                slot["room"] or "—", slot["instructor"] or "—", " · ".join(notes) or "—")])
    table = Table(rows, colWidths=[90, 87, 215, 85, 140, 135], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#183455")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#eef4fa"), colors.white]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 10), ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    blocks.extend([table, Spacer(1, 14)])
    if data["has_pending_changes"]:
        blocks.append(text("Son onaylı program gösteriliyor." if tr else "Showing your last approved schedule."))
    if data["unscheduled"]:
        blocks.append(text(("Saati beklenenler · " if tr else "Times pending · ") + ", ".join(data["unscheduled"])))
    doc.build(blocks)
    return buffer.getvalue()


def download_schedule(data, term, params, extension):
    if extension == "ics":
        content, mime = calendar(data, term, params), "text/calendar; charset=utf-8"
    else:
        content, mime = pdf(data, term, params.get("lang") == "tr"), "application/pdf"
    return HttpResponse(content, content_type=mime, headers={
        "Content-Disposition": f'attachment; filename="qualt-{term.pk}.{extension}"',
        "Cache-Control": "private, no-store",
    })
