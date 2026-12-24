"""Create many accounts at once from an Excel (.xlsx) or CSV file.

Used by the User accounts page (/api/auth/users/import/) and by the Django admin
(Users > Import from Excel or CSV). Every row goes through the same
UserCreateSerializer as a single account, so the rules do not change: students need
a student number, a department and a class year, the advisor must be an active
instructor of the same department, and each account gets a generated temporary
password by email and must change it at first sign-in.

The file is checked as a whole first. Accounts are created only when every row is
valid, all in one transaction; welcome emails are sent after it commits.
"""

import csv
import io
from dataclasses import dataclass, field

from django.db import transaction
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font

from departments.models import Department

from .models import User
from .serializers import UserCreateSerializer, create_account, send_account_email

COLUMNS = ["email", "first_name", "last_name", "role", "student_no", "department", "class_year", "advisor"]
REQUIRED_COLUMNS = {"email", "role"}
MAX_ROWS = 500
MAX_BYTES = 2 * 1024 * 1024

COLUMN_HELP = {
    "email": "Required. School email; also the sign-in name.",
    "first_name": "First name.",
    "last_name": "Last name.",
    "role": "Required. STUDENT, INSTRUCTOR, HEAD or ADMIN.",
    "student_no": "Required for students, unique. Left empty for other roles.",
    "department": "Department code (e.g. CSE). Required for every role except ADMIN.",
    "class_year": "Students only: 1 to 6.",
    "advisor": "Students only, optional: the email of an existing instructor of the same department.",
}


class BulkImportError(Exception):
    """The file itself cannot be read (wrong type, too big, missing columns...)."""


@dataclass
class Row:
    line: int
    values: dict
    errors: list = field(default_factory=list)
    serializer: UserCreateSerializer | None = None

    @property
    def ok(self):
        return not self.errors


def read_rows(upload):
    """[(line number, {column: text})] for the non-empty rows of an .xlsx or .csv upload."""
    name = (getattr(upload, "name", "") or "").lower()
    data = upload.read()
    if len(data) > MAX_BYTES:
        raise BulkImportError("The file is larger than 2 MB.")

    if name.endswith(".xlsx"):
        try:
            sheet = load_workbook(io.BytesIO(data), read_only=True, data_only=True).worksheets[0]
        except Exception:
            raise BulkImportError("The Excel file could not be read. Save it again as .xlsx.")
        table = [[_cell(value) for value in row] for row in sheet.iter_rows(values_only=True)]
    elif name.endswith(".csv"):
        table = list(csv.reader(io.StringIO(_decode(data)), delimiter=_delimiter(data)))
    else:
        raise BulkImportError("Upload an Excel (.xlsx) or CSV (.csv) file.")

    if not table:
        raise BulkImportError("The file is empty.")
    header = [str(value).strip().lower() for value in table[0]]
    missing = REQUIRED_COLUMNS - set(header)
    if missing:
        raise BulkImportError(
            "Missing column(s): " + ", ".join(sorted(missing)) + ". Download the template for the right headers."
        )
    unknown = [column for column in header if column and column not in COLUMNS]
    if unknown:
        raise BulkImportError("Unknown column(s): " + ", ".join(unknown) + ".")

    rows = []
    for line, cells in enumerate(table[1:], start=2):
        values = {
            column: (str(cells[index]).strip() if index < len(cells) and cells[index] is not None else "")
            for index, column in enumerate(header) if column
        }
        if any(values.values()):
            rows.append((line, values))
    if not rows:
        raise BulkImportError("The file has no account rows under the header.")
    if len(rows) > MAX_ROWS:
        raise BulkImportError(f"At most {MAX_ROWS} accounts can be imported at once.")
    return rows


def check_rows(rows):
    """Validate every row like a single account, plus duplicates inside the file."""
    departments = {department.code.upper(): department for department in Department.objects.all()}
    advisor_emails = {values.get("advisor", "").lower() for _, values in rows} - {""}
    advisors = {user.email.lower(): user for user in User.objects.filter(email__in=advisor_emails)}

    checked, seen_emails, seen_numbers = [], {}, {}
    for line, values in rows:
        row = Row(line, values)
        payload, problems = _payload(values, departments, advisors)
        row.errors.extend(problems)

        email = values.get("email", "").lower()
        number = values.get("student_no", "")
        if email and email in seen_emails:
            row.errors.append(f"email: same as row {seen_emails[email]}.")
        seen_emails.setdefault(email, line)
        if number and payload.get("role") == User.Role.STUDENT:
            if number in seen_numbers:
                row.errors.append(f"student_no: same as row {seen_numbers[number]}.")
            seen_numbers.setdefault(number, line)

        if not problems:
            serializer = UserCreateSerializer(data=payload)
            if serializer.is_valid():
                row.serializer = serializer
            else:
                row.errors.extend(_messages(serializer.errors))
        checked.append(row)
    return checked


def create_users(rows):
    """Create every row's account in one transaction, then send the welcome emails."""
    if not rows or any(not row.ok for row in rows):
        raise BulkImportError("Fix every row before creating accounts.")
    with transaction.atomic():
        users = [create_account(row.serializer.validated_data) for row in rows]
    for user in users:
        send_account_email(user)
    return users


def summary(rows, users=None):
    """JSON-friendly result for the API and the admin page."""
    created = {user.email.lower(): user for user in users or []}
    result_rows = []
    for row in rows:
        item = {
            "line": row.line,
            "email": row.values.get("email", ""),
            "name": " ".join(part for part in (row.values.get("first_name"), row.values.get("last_name")) if part),
            "role": row.values.get("role", "").upper(),
            "department": row.values.get("department", "").upper(),
            "errors": row.errors,
        }
        user = created.get(item["email"].lower())
        if user:
            item.update(id=user.pk, temporary_password=user.temporary_password)
        result_rows.append(item)
    valid = sum(row.ok for row in rows)
    return {
        "rows": result_rows,
        "valid": valid,
        "invalid": len(rows) - valid,
        "created": len(users or []),
    }


def template_workbook():
    """An .xlsx with the headers, two example rows and a sheet explaining the columns."""
    book = Workbook()
    sheet = book.active
    sheet.title = "Accounts"
    sheet.append(COLUMNS)
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    example = Department.objects.filter(is_active=True).first()
    code = example.code if example else "CSE"
    sheet.append(["ayse.kaya@school.edu", "Ayşe", "Kaya", "STUDENT", "2026001", code, 1, ""])
    sheet.append(["mehmet.demir@school.edu", "Mehmet", "Demir", "INSTRUCTOR", "", code, "", ""])
    for column, width in zip("ABCDEFGH", (30, 14, 14, 12, 12, 12, 10, 30)):
        sheet.column_dimensions[column].width = width

    help_sheet = book.create_sheet("Help")
    help_sheet.append(["Column", "What to write"])
    for name in COLUMNS:
        help_sheet.append([name, COLUMN_HELP[name]])
    help_sheet.append([])
    help_sheet.append(["Department codes"])
    for department in Department.objects.filter(is_active=True):
        help_sheet.append([department.code, department.name])
    help_sheet.append([])
    help_sheet.append(["Delete the example rows before importing. Each account gets a temporary password by email."])
    help_sheet.column_dimensions["A"].width = 18
    help_sheet.column_dimensions["B"].width = 90
    for cell in help_sheet[1]:
        cell.font = Font(bold=True)

    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def _payload(values, departments, advisors):
    problems = []
    role = values.get("role", "").upper()
    if role not in User.Role.values:
        problems.append("role: use STUDENT, INSTRUCTOR, HEAD or ADMIN.")
    payload = {
        "email": values.get("email", ""),
        "first_name": values.get("first_name", ""),
        "last_name": values.get("last_name", ""),
        "role": role,
        "student_no": values.get("student_no") or None,
        "department": None,
        "advisor": None,
        "class_year": None,
    }
    code = values.get("department", "").upper()
    if code:
        if code in departments:
            payload["department"] = departments[code].pk
        else:
            problems.append(f"department: no department with code {code}.")
    year = values.get("class_year", "")
    if year:
        if year.isdigit():
            payload["class_year"] = int(year)
        else:
            problems.append("class_year: write a number from 1 to 6.")
    advisor = values.get("advisor", "").lower()
    if advisor:
        if advisor in advisors:
            payload["advisor"] = advisors[advisor].pk
        else:
            problems.append(f"advisor: no account with email {advisor}.")
    if role and role != User.Role.STUDENT:
        # Same as the single-account form: these only apply to students.
        payload["advisor"] = None
        payload["class_year"] = None
    return payload, problems


def _messages(errors):
    out = []
    for name, value in errors.items():
        items = value if isinstance(value, list) else [value]
        for item in items:
            out.append(str(item) if name == "non_field_errors" else f"{name}: {item}")
    return out


def _cell(value):
    # Excel stores numbers such as 2026001 or 1 as 2026001.0 / 1.0.
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def _decode(data):
    for encoding in ("utf-8-sig", "cp1254"):  # cp1254: CSV saved by Turkish Excel
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise BulkImportError("The CSV file could not be read. Save it as CSV UTF-8.")


def _delimiter(data):
    first_line = data.split(b"\n", 1)[0]
    return max((b";", b",", b"\t"), key=first_line.count).decode()
