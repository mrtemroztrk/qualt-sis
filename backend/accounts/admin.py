from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.core import signing
from django.core.exceptions import PermissionDenied
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import HttpResponse
from django.template.response import TemplateResponse
from django.urls import path

from . import bulk_import
from .models import User

# A checked file waits in a signed form field until "Create accounts" (no server-side storage).
IMPORT_SALT = "accounts.bulk-import"
IMPORT_MAX_AGE = 60 * 60


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    ordering = ("email",)
    list_display = ("email", "username", "student_no", "role", "must_change_password", "is_active")
    list_filter = ("role", "is_active")
    search_fields = ("email", "username", "student_no")
    change_list_template = "admin/accounts/user/change_list.html"

    fieldsets = UserAdmin.fieldsets + (
        ("Academic", {"fields": ("role", "student_no", "department", "advisor", "class_year", "must_change_password")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Academic", {"fields": ("email", "role", "student_no", "department", "advisor", "class_year")}),
    )

    def get_urls(self):
        return [
            path("import/", self.admin_site.admin_view(self.import_view), name="accounts_user_import"),
            path(
                "import/template/",
                self.admin_site.admin_view(self.template_view),
                name="accounts_user_import_template",
            ),
        ] + super().get_urls()

    def import_view(self, request):
        """Upload > check every row > Create accounts (same rules as the User accounts page)."""
        if not self.has_add_permission(request):
            raise PermissionDenied
        context = {
            **self.admin_site.each_context(request),
            "opts": self.model._meta,
            "title": "Import accounts from Excel or CSV",
            "columns": bulk_import.COLUMN_HELP.items(),
            "max_rows": bulk_import.MAX_ROWS,
        }
        if request.method == "POST":
            try:
                if "create" in request.POST:
                    name, data = signing.loads(
                        request.POST.get("token", ""), salt=IMPORT_SALT, max_age=IMPORT_MAX_AGE,
                    )
                    upload = SimpleUploadedFile(name, data.encode("latin-1"))
                    rows = bulk_import.check_rows(bulk_import.read_rows(upload))
                    users = bulk_import.create_users(rows)
                    context.update(result=bulk_import.summary(rows, users), created=True)
                else:
                    upload = request.FILES.get("file")
                    if upload is None:
                        raise bulk_import.BulkImportError("Choose an Excel or CSV file.")
                    data = upload.read()
                    upload.seek(0)
                    rows = bulk_import.check_rows(bulk_import.read_rows(upload))
                    context["result"] = bulk_import.summary(rows)
                    if context["result"]["invalid"] == 0:
                        context["token"] = signing.dumps(
                            (upload.name, data.decode("latin-1")), salt=IMPORT_SALT, compress=True,
                        )
            except bulk_import.BulkImportError as error:
                context["error"] = str(error)
            except signing.BadSignature:
                context["error"] = "The checked file expired. Upload it again."
        return TemplateResponse(request, "admin/accounts/user/import.html", context)

    def template_view(self, request):
        if not self.has_add_permission(request):
            raise PermissionDenied
        response = HttpResponse(
            bulk_import.template_workbook(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="accounts-template.xlsx"'
        return response
