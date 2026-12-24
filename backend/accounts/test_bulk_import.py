import io
import re

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from openpyxl import Workbook, load_workbook
from rest_framework.test import APIClient

from departments.models import Department

from .models import User

IMPORT = "/api/auth/users/import/"
TEMPLATE = "/api/auth/users/import/template/"
HEADER = "email,first_name,last_name,role,student_no,department,class_year,advisor"


def csv_file(*lines, header=HEADER, name="accounts.csv", encoding="utf-8"):
    return SimpleUploadedFile(name, "\n".join((header, *lines)).encode(encoding), content_type="text/csv")


def xlsx_file(rows, name="accounts.xlsx"):
    book = Workbook()
    for row in rows:
        book.active.append(row)
    data = io.BytesIO()
    book.save(data)
    return SimpleUploadedFile(name, data.getvalue())


class BulkImportWorld:
    def build(self):
        self.cse = Department.objects.create(code="CSE", name="Computer Engineering")
        self.ee = Department.objects.create(code="EE", name="Electrical Engineering")
        self.admin = User.objects.create_user(
            username="admin@x.test", email="admin@x.test", password="x", role="ADMIN", must_change_password=False,
        )
        self.advisor = User.objects.create_user(
            username="hoca@x.test", email="hoca@x.test", password="x", role="INSTRUCTOR",
            department=self.cse, must_change_password=False,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def post(self, upload, apply=False):
        data = {"file": upload}
        if apply:
            data["apply"] = "true"
        return self.client.post(IMPORT, data, format="multipart")


class BulkImportApiTests(BulkImportWorld, TestCase):
    def setUp(self):
        self.build()

    def test_check_lists_rows_and_saves_nothing(self):
        response = self.post(csv_file(
            "ayse@x.test,Ayşe,Kaya,STUDENT,2026001,CSE,1,hoca@x.test",
            "ali@x.test,Ali,Veli,instructor,,cse,,",
        ))
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual((response.data["valid"], response.data["invalid"], response.data["created"]), (2, 0, 0))
        self.assertEqual(response.data["rows"][1]["role"], "INSTRUCTOR")
        self.assertFalse(User.objects.filter(email="ayse@x.test").exists())
        self.assertEqual(len(mail.outbox), 0)

    def test_apply_creates_every_account_with_a_temporary_password(self):
        response = self.post(csv_file(
            "ayse@x.test,Ayşe,Kaya,STUDENT,2026001,CSE,1,hoca@x.test",
            "boss@x.test,Bora,Baş,HEAD,,EE,,",
            "root@x.test,Rana,Kök,ADMIN,,,,",
        ), apply=True)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["created"], 3)
        student = User.objects.get(email="ayse@x.test")
        self.assertEqual((student.department, student.advisor, student.class_year), (self.cse, self.advisor, 1))
        self.assertTrue(student.must_change_password)
        password = response.data["rows"][0]["temporary_password"]
        self.assertTrue(student.check_password(password))
        self.assertEqual(len(mail.outbox), 3)
        self.assertIn(password, mail.outbox[0].body)

    def test_excel_file_with_number_cells(self):
        upload = xlsx_file([HEADER.split(","), ["ayse@x.test", "Ayşe", "Kaya", "STUDENT", 2026001, "CSE", 2, ""]])
        response = self.post(upload, apply=True)
        self.assertEqual(response.status_code, 201, response.data)
        student = User.objects.get(email="ayse@x.test")
        self.assertEqual((student.student_no, student.class_year), ("2026001", 2))

    def test_turkish_excel_csv_with_semicolons(self):
        upload = csv_file("sule@x.test;Şule;Işık;STUDENT;2026009;CSE;3;", header=HEADER.replace(",", ";"),
                          encoding="cp1254")
        response = self.post(upload)
        self.assertEqual(response.data["valid"], 1, response.data)
        self.assertEqual(response.data["rows"][0]["name"], "Şule Işık")

    def test_one_bad_row_stops_the_whole_file(self):
        User.objects.create_user(username="old@x.test", email="old@x.test", password="x", role="ADMIN")
        response = self.post(csv_file(
            "ok@x.test,Ok,Ok,STUDENT,1,CSE,1,",
            "old@x.test,Old,User,ADMIN,,,,",
            "nodept@x.test,No,Dept,STUDENT,2,XYZ,1,",
            "nonumber@x.test,No,Number,STUDENT,,CSE,1,",
            "ok@x.test,Same,Email,INSTRUCTOR,,CSE,,",
            "wrongadvisor@x.test,W,A,STUDENT,3,EE,1,hoca@x.test",
            "badrole@x.test,B,R,TEACHER,,CSE,,",
        ), apply=True)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["created"], 0)
        problems = {row["email"]: " ".join(row["errors"]) for row in response.data["rows"]}
        self.assertEqual(response.data["rows"][0]["errors"], [])
        self.assertIn("email", problems["old@x.test"])
        self.assertIn("XYZ", problems["nodept@x.test"])
        self.assertIn("student_no", problems["nonumber@x.test"])
        self.assertIn("same as row 2", " ".join(response.data["rows"][4]["errors"]))
        self.assertIn("advisor", problems["wrongadvisor@x.test"])
        self.assertIn("role", problems["badrole@x.test"])
        self.assertFalse(User.objects.filter(email="ok@x.test").exists())
        self.assertEqual(len(mail.outbox), 0)

    def test_unreadable_files_are_refused(self):
        cases = [
            (SimpleUploadedFile("list.pdf", b"%PDF"), "xlsx"),
            (csv_file("a@x.test", header="email"), "role"),
            (csv_file("a@x.test,STUDENT,x", header="email,role,phone"), "phone"),
            (csv_file(), "no account rows"),
        ]
        for upload, text in cases:
            with self.subTest(text=text):
                response = self.post(upload)
                self.assertEqual(response.status_code, 400)
                self.assertIn(text, response.data["detail"])

    def test_only_admin_can_import(self):
        self.client.force_authenticate(self.advisor)
        self.assertEqual(self.post(csv_file("a@x.test,A,B,ADMIN,,,,")).status_code, 403)
        self.assertEqual(self.client.get(TEMPLATE).status_code, 403)

    def test_template_has_the_columns_and_department_codes(self):
        response = self.client.get(TEMPLATE)
        self.assertEqual(response.status_code, 200)
        book = load_workbook(io.BytesIO(response.content))
        self.assertEqual([cell.value for cell in book["Accounts"][1]], HEADER.split(","))
        codes = [row[0] for row in book["Help"].iter_rows(values_only=True)]
        self.assertIn("CSE", codes)
        self.assertIn("EE", codes)


class BulkImportAdminTests(BulkImportWorld, TestCase):
    """The same import in the Django admin: check, then create from the signed token."""

    def setUp(self):
        self.build()
        self.superuser = User.objects.create_superuser(
            username="super@x.test", email="super@x.test", password="pw", role="ADMIN",
        )
        self.client.force_login(self.superuser)
        self.url = "/admin/accounts/user/import/"

    def test_changelist_links_to_the_import(self):
        self.assertContains(self.client.get("/admin/accounts/user/"), self.url)

    def test_check_then_create(self):
        response = self.client.post(self.url, {"file": csv_file("ayse@x.test,Ayşe,Kaya,STUDENT,2026001,CSE,1,")})
        self.assertContains(response, "All 1 row(s) are valid")
        self.assertFalse(User.objects.filter(email="ayse@x.test").exists())
        token = re.search(r'name="token" value="([^"]+)"', response.content.decode()).group(1)

        response = self.client.post(self.url, {"token": token, "create": "1"})
        self.assertContains(response, "1 account(s) created")
        self.assertTrue(User.objects.filter(email="ayse@x.test").exists())
        self.assertEqual(len(mail.outbox), 1)

    def test_a_file_with_problems_cannot_be_created(self):
        response = self.client.post(self.url, {"file": csv_file("x@x.test,X,Y,STUDENT,,CSE,1,")})
        self.assertContains(response, "have problems")
        self.assertNotContains(response, 'name="token"')

    def test_a_forged_token_is_refused(self):
        response = self.client.post(self.url, {"token": "forged", "create": "1"})
        self.assertContains(response, "expired")
        self.assertEqual(User.objects.count(), 3)

    def test_staff_without_add_permission_is_refused(self):
        staff = User.objects.create_user(username="s@x.test", email="s@x.test", password="pw", is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get(self.url).status_code, 403)
