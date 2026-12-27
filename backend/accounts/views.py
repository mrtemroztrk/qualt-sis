import logging
from smtplib import SMTPException
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes

from django.db import IntegrityError
from django.http import HttpResponse
from rest_framework.parsers import MultiPartParser

from config.throttles import AddressThrottle, LimitedMixin

from . import bulk_import, login_limit
from .permissions import IsAdmin
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    UserAssignmentSerializer,
    UserCreateSerializer,
    UserSerializer,
)
from .models import User

logger = logging.getLogger(__name__)


class LoginView(LimitedMixin, TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_message = "Too many failed sign-in attempts. Please try again in 15 minutes."

    def post(self, request, *args, **kwargs):
        # The backend refuses as well (see login_limit.py); this only gives a clear answer.
        if login_limit.is_blocked(request, login_limit.email_in(request)):
            self.throttled(request, login_limit.WINDOW)
        return super().post(request, *args, **kwargs)


class MeView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.must_change_password = False
        user.save()

        return Response(
            {"detail": "Password changed successfully."},
            status=status.HTTP_200_OK,
        )


class PasswordResetThrottle(AddressThrottle):
    scope = "password-reset"
    rate = "60/hour"  # a whole campus can share one address


class PasswordResetEmailThrottle(AddressThrottle):
    """So that nobody can fill someone's mailbox with reset emails."""

    scope = "password-reset-email"
    rate = "3/hour"

    def get_cache_key(self, request, view):
        email = login_limit.email_in(request)
        return self.cache_format % {"scope": self.scope, "ident": email} if email else None


class PasswordResetRequestView(LimitedMixin, APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetThrottle, PasswordResetEmailThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            is_active=True,
        ).first()
        if user and user.has_usable_password():
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = settings.PASSWORD_RESET_URL or request.build_absolute_uri("/")
            reset_url = f"{reset_url}?{urlencode({'uid': uid, 'token': token})}"
            try:
                send_mail(
                    subject="Reset your QUALT password",
                    message=(
                        "A password reset was requested for your QUALT account.\n\n"
                        f"Use this link to choose a new password:\n{reset_url}\n\n"
                        "If you did not request this, you can ignore this email."
                    ),
                    from_email=None,
                    recipient_list=[user.email],
                )
            except (SMTPException, OSError):
                logger.exception("Could not send a password reset email.")

        return Response({
            "detail": "If an account with that email exists, a password reset link will be sent.",
        })


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["new_password"])
        user.must_change_password = False
        user.save(update_fields=["password", "must_change_password"])
        return Response({"detail": "Password reset successfully."}, status=status.HTTP_200_OK)


class CreateUserView(generics.CreateAPIView):
    permission_classes = [IsAdmin]
    serializer_class = UserCreateSerializer


class UserAssignmentView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAdmin]
    serializer_class = UserAssignmentSerializer
    queryset = User.objects.all()
    http_method_names = ["get", "patch", "head", "options"]


class BulkUserImportView(APIView):
    """POST multipart `file` (.xlsx or .csv): check every row; with `apply=true` also create them.

    Without `apply` nothing is saved: the answer lists each row and its problems.
    With `apply=true` the accounts are created only if every row is valid (else 400).
    The 201 answer adds each new account's id and temporary password, as the single
    account form shows it; the same password is also emailed to the user.
    """

    permission_classes = [IsAdmin]
    parser_classes = [MultiPartParser]

    def post(self, request):
        upload = request.FILES.get("file")
        if upload is None:
            return Response({"detail": "Choose an Excel or CSV file."}, status=status.HTTP_400_BAD_REQUEST)
        apply = str(request.data.get("apply", "")).lower() in ("1", "true", "yes")
        try:
            rows = bulk_import.check_rows(bulk_import.read_rows(upload))
        except bulk_import.BulkImportError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)

        if not apply:
            return Response(bulk_import.summary(rows))
        if any(not row.ok for row in rows):
            return Response(
                {**bulk_import.summary(rows), "detail": "No account was created. Fix the rows with problems."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            users = bulk_import.create_users(rows)
        except IntegrityError:
            # Another account with one of these emails or student numbers appeared since the check.
            return Response(
                {"detail": "No account was created: the data changed meanwhile. Check the file again."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(bulk_import.summary(rows, users), status=status.HTTP_201_CREATED)


class BulkUserTemplateView(APIView):
    """GET an .xlsx template with the columns, examples and the department codes."""

    permission_classes = [IsAdmin]

    def get(self, request):
        response = HttpResponse(
            bulk_import.template_workbook(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="accounts-template.xlsx"'
        return response
