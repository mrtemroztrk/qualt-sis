"""Stops password guessing: too many wrong passwords block sign-in for a while.

It sits in the authentication backend, so it covers both /api/auth/login/ and /admin/.
Only wrong passwords count. Limits are per email and address, so guessing from elsewhere
does not lock the real owner out, plus a wider one per address for trying many accounts
(a whole campus can share one address, hence the higher number).
"""
from django.contrib.auth.backends import ModelBackend
from django.core.cache import cache
from django.core.exceptions import PermissionDenied
from rest_framework.throttling import BaseThrottle

WINDOW = 15 * 60  # seconds
MAX_PER_ACCOUNT = 10
MAX_PER_ADDRESS = 100


def email_in(request):
    """The email typed in an API request, or "" when the body is not an object."""
    data = request.data
    return str(data.get("email") or "").strip().lower() if hasattr(data, "get") else ""


def _limits(request, email):
    address = BaseThrottle().get_ident(request)
    email = str(email or "").strip().lower()
    return [
        (f"login-failed:{address}:{email}", MAX_PER_ACCOUNT),
        (f"login-failed:{address}", MAX_PER_ADDRESS),
    ]


def is_blocked(request, email):
    return any(cache.get(key, 0) >= limit for key, limit in _limits(request, email))


def record_failure(request, email):
    for key, _ in _limits(request, email):
        # add() starts the window; incr() keeps its end time.
        if not cache.add(key, 1, WINDOW):
            try:
                cache.incr(key)
            except ValueError:  # the window ended in between
                cache.set(key, 1, WINDOW)


class LimitedModelBackend(ModelBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        email = username if username is not None else kwargs.get("email")
        if request is None or email is None:
            return super().authenticate(request, username=username, password=password, **kwargs)
        if is_blocked(request, email):
            raise PermissionDenied
        user = super().authenticate(request, username=username, password=password, **kwargs)
        if user is None:
            record_failure(request, email)
        else:
            cache.delete(_limits(request, email)[0][0])
        return user
