"""Both downloads use the same aggregate data as the dashboard."""
from io import BytesIO
from xml.sax.saxutils import escape

from django.http import HttpResponse
from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


def lines(data):
    yield ["Section", data["section"]]
    yield ["Approved students", data["roster"], "Target (%)", data["target"]]
    yield ["Previous term", data["previous_term"] or "None"]
    yield ["Outcome", "Title", "Measured", "Mean", "Previous mean", "At target", "At target (%)",
           "Below 50", "50 to <70", "70 to 100", "PO links (weight)"]
    for row in data["outcomes"]:
        yield [row["code"], row["title"], row["measured"], row["average"], row.get("previous"),
               row["met"], row["rate"], *row["distribution"], ", ".join(row["links"])]
    yield ["Review", ", ".join(data["improve"]) or "None"]
    for issue in data["issues"]:
        yield ["Check", issue]


def export(data, extension):
    buffer = BytesIO()
    if extension == "xlsx":
        book = Workbook()
        sheet = book.active
        sheet.title = "Outcomes"
        for row in lines(data):
            sheet.append(row)
            for cell in sheet[sheet.max_row]:
                if isinstance(cell.value, str):
                    cell.data_type = "s"
        for col in sheet.columns:
            sheet.column_dimensions[col[0].column_letter].width = min(65, max(14, max(len(str(c.value)) for c in col) + 3))
        sheet.freeze_panes = "B5"
        book.save(buffer)
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    else:
        pdfmetrics.registerFont(TTFont("DejaVu", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
        style = ParagraphStyle("report", fontName="DejaVu", fontSize=11, leading=16)
        blocks = []

        def add(line):
            blocks.extend([Paragraph(escape(line), style), Spacer(1, 9)])

        add(f"Course accreditation report · {data['section']}")
        add(f"Approved students: {data['roster']} · Target: {data['target']}% · Previous term: {data['previous_term'] or 'None'}")
        for row in data["outcomes"]:
            add(f"{row['code']} · {row['title']}")
            if row["measured"]:
                add(f"Mean: {row['average']} · Previous: {row.get('previous') if row.get('previous') is not None else '-'}"
                    f" · At target: {row['met']}/{row['measured']} ({row['rate']}%)")
            else:
                add("No published evidence.")
            add("Below 50 / 50 to <70 / 70 to 100: " + " / ".join(map(str, row["distribution"])))
            add("Program outcomes (weight): " + (", ".join(row["links"]) or "None"))
        add("Review: " + (", ".join(data["improve"]) or "None"))
        for issue in data["issues"]:
            add(issue)
        SimpleDocTemplate(buffer, pagesize=A4).build(blocks)
        mime = "application/pdf"
    return HttpResponse(buffer.getvalue(), content_type=mime, headers={
        "Content-Disposition": f'attachment; filename="outcomes.{extension}"',
    })
