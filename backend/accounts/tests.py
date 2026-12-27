from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from . import login_limit
from .models import User


class PasswordResetTests(TestCase):
    def setUp(self):
        cache.clear()  # request limits are counted there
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


class LoginLimitTests(TestCase):
    PASSWORD = "OriginalPassword#2026"

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client = APIClient()
        self.user = User.objects.create_user(username="a@example.test", email="a@example.test",
                                             password=self.PASSWORD, must_change_password=False)

    def login(self, password, email="a@example.test", **extra):
        return self.client.post(reverse("login"), {"email": email, "password": password}, format="json", **extra)

    def test_too_many_wrong_passwords_block_even_the_right_one(self):
        for _ in range(login_limit.MAX_PER_ACCOUNT):
            self.assertEqual(self.login("wrong").status_code, 401)
        response = self.login(self.PASSWORD, email="A@example.test")
        self.assertEqual(response.status_code, 429)
        self.assertIn("Too many failed sign-in attempts", response.data["detail"])
        self.assertIn("Retry-After", response)

    def test_the_owner_can_still_sign_in_from_another_address(self):
        for _ in range(login_limit.MAX_PER_ACCOUNT):
            self.login("wrong", REMOTE_ADDR="10.0.0.1")
        self.assertEqual(self.login(self.PASSWORD, REMOTE_ADDR="10.0.0.1").status_code, 429)
        self.assertEqual(self.login(self.PASSWORD, REMOTE_ADDR="10.0.0.2").status_code, 200)

    def test_a_made_up_forwarded_address_does_not_avoid_the_limit(self):
        for number in range(login_limit.MAX_PER_ACCOUNT):
            self.login("wrong", HTTP_X_FORWARDED_FOR=f"1.2.3.{number}")
        self.assertEqual(self.login(self.PASSWORD, HTTP_X_FORWARDED_FOR="9.9.9.9").status_code, 429)

    def test_trying_many_accounts_from_one_address_is_blocked(self):
        with patch.object(login_limit, "MAX_PER_ADDRESS", 5):
            for number in range(5):
                self.login("wrong", email=f"user{number}@example.test")
            self.assertEqual(self.login(self.PASSWORD).status_code, 429)

    def test_a_successful_sign_in_resets_the_count(self):
        for _ in range(2):
            for _ in range(login_limit.MAX_PER_ACCOUNT - 1):
                self.login("wrong")
            self.assertEqual(self.login(self.PASSWORD).status_code, 200)

    def test_the_django_admin_login_is_limited_too(self):
        User.objects.create_superuser(username="root@example.test", email="root@example.test", password=self.PASSWORD)
        form = {"username": "root@example.test", "password": "wrong"}
        for _ in range(login_limit.MAX_PER_ACCOUNT):
            self.client.post("/admin/login/", form)
        self.client.post("/admin/login/", {**form, "password": self.PASSWORD})
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_a_body_that_is_not_an_object_is_a_plain_error(self):
        for name in ("login", "password_reset"):
            self.assertEqual(self.client.post(reverse(name), [1], format="json").status_code, 400)

    def test_reset_emails_to_one_person_are_limited(self):
        answers = [self.client.post(reverse("password_reset"), {"email": "a@example.test"}, format="json").status_code
                   for _ in range(4)]
        self.assertEqual(answers, [200, 200, 200, 429])
        self.assertEqual(len(mail.outbox), 3)

    @override_settings(PASSWORD_RESET_URL="https://obs.example.test/", ALLOWED_HOSTS=["*"])
    def test_the_reset_link_ignores_the_address_in_the_request(self):
        self.client.post(reverse("password_reset"), {"email": "a@example.test"}, format="json", HTTP_HOST="evil.test")
        self.assertIn("https://obs.example.test/?uid=", mail.outbox[0].body)
        self.assertNotIn("evil.test", mail.outbox[0].body)


class SessionsEndWithThePasswordTests(TestCase):
    def test_old_access_and_refresh_tokens_stop_working(self):
        cache.clear()
        User.objects.create_user(username="a@example.test", email="a@example.test",
                                 password="OriginalPassword#2026", must_change_password=False)
        client = APIClient()
        login = {"email": "a@example.test", "password": "OriginalPassword#2026"}
        tokens = client.post(reverse("login"), login, format="json").data
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        self.assertEqual(client.get(reverse("me")).status_code, 200)

        changed = client.post(reverse("change_password"), {
            "old_password": login["password"], "new_password": "NewSecurePassword#2026"}, format="json")
        self.assertEqual(changed.status_code, 200, changed.data)

        self.assertEqual(client.get(reverse("me")).status_code, 401)
        client.credentials()
        refreshed = client.post(reverse("token_refresh"), {"refresh": tokens["refresh"]}, format="json")
        if refreshed.status_code == 200:  # it may hand out a token, but a useless one
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access']}")
            self.assertEqual(client.get(reverse("me")).status_code, 401)
