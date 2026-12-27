"""Request limits that answer with one plain sentence the frontend can translate."""
from rest_framework.exceptions import Throttled
from rest_framework.throttling import SimpleRateThrottle


class LimitedMixin:
    """For views with throttle_classes: a fixed message instead of DRF's, which has the seconds inside."""

    throttle_message = "Too many requests. Please wait a little and try again."

    def throttled(self, request, wait):
        error = Throttled(detail=self.throttle_message)
        error.wait = wait  # sent as the Retry-After header
        raise error


class AddressThrottle(SimpleRateThrottle):
    """Limit per visitor address, for pages that need no sign-in."""

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class AccountThrottle(SimpleRateThrottle):
    """Limit per signed-in user."""

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": request.user.pk}
