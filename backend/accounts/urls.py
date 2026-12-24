from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    BulkUserImportView,
    BulkUserTemplateView,
    ChangePasswordView,
    CreateUserView,
    LoginView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    UserAssignmentView,
)

urlpatterns = [
    path("login/", LoginView.as_view(), name="login"),
    path("password-reset/", PasswordResetRequestView.as_view(), name="password_reset"),
    path("password-reset/confirm/", PasswordResetConfirmView.as_view(), name="password_reset_confirm"),
    path("refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", MeView.as_view(), name="me"),
    path("change-password/", ChangePasswordView.as_view(), name="change_password"),
    path("users/", CreateUserView.as_view(), name="create_user"),
    path("users/import/", BulkUserImportView.as_view(), name="bulk_user_import"),
    path("users/import/template/", BulkUserTemplateView.as_view(), name="bulk_user_template"),
    path("users/<int:pk>/", UserAssignmentView.as_view(), name="user_assignment"),
]
