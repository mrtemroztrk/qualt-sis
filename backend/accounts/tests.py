from django.test import TestCase
from django.core import mail
from django.urls import reverse
from rest_framework.test import APIClient

from .models import User


class PasswordResetTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.email = "student@example.test"
        self.user = User.objects.create_user(
            username=self.email,
            email=self.email,
            password="OriginalPassword#2026",
            must_change_password=True,
        )

    def test_request_returns_same_response_for_known_and_unknown_email(self):
        url = reverse("password_reset")
        known = self.client.post(url, {"email": self.email}, format="json")
        unknown = self.client.post(url, {"email": "missing@example.test"}, format="json")

        self.assertEqual(known.status_code, 200)
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("?uid=", mail.outbox[0].body)

    def test_valid_reset_link_changes_password_and_can_only_be_used_once(self):
        self.client.post(reverse("password_reset"), {"email": self.email}, format="json")
        link = next(part for part in mail.outbox[0].body.split() if "uid=" in part)
        query = dict(item.split("=", 1) for item in link.split("?", 1)[1].split("&"))
        payload = {
            "uid": query["uid"],
            "token": query["token"],
            "new_password": "NewSecurePassword#2026",
        }

        response = self.client.post(reverse("password_reset_confirm"), payload, format="json")
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(payload["new_password"]))
        self.assertFalse(self.user.must_change_password)

        reused = self.client.post(reverse("password_reset_confirm"), payload, format="json")
        self.assertEqual(reused.status_code, 400)

    def test_invalid_token_and_weak_password_are_rejected(self):
        invalid = self.client.post(
            reverse("password_reset_confirm"),
            {"uid": "MQ", "token": "invalid", "new_password": "NewSecurePassword#2026"},
            format="json",
        )
        self.assertEqual(invalid.status_code, 400)

        self.client.post(reverse("password_reset"), {"email": self.email}, format="json")
        link = next(part for part in mail.outbox[0].body.split() if "uid=" in part)
        query = dict(item.split("=", 1) for item in link.split("?", 1)[1].split("&"))
        weak_password = self.client.post(
            reverse("password_reset_confirm"),
            {"uid": query["uid"], "token": query["token"], "new_password": "123"},
            format="json",
        )
        self.assertEqual(weak_password.status_code, 400)
