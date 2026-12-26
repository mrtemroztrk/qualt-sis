import logging
from threading import BoundedSemaphore

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from config.throttles import AccountThrottle, LimitedMixin

from . import agent
from .serializers import ChatSerializer

logger = logging.getLogger(__name__)

UNAVAILABLE = "The assistant is not available right now. Please try again later."


BUSY = "The assistant is helping others right now. Please try again in a moment."

# One GPU answers everyone, one after another. An answer keeps a server thread waiting for
# seconds, so a queue of them would leave no thread for the other pages.
MAX_AT_ONCE = 3
slots = BoundedSemaphore(MAX_AT_ONCE)


class AssistantThrottle(AccountThrottle):
    scope = "assistant"
    rate = "15/min"


class AssistantChatView(LimitedMixin, APIView):
    """POST {message, history: [{role, content}, ...], language: "tr"|"en"} -> {reply, tour}.

    `tour` is the id of a guided tour the frontend can offer (see tours.py), or null.

    Uses the default permissions: signed in and password already changed.
    The chat is not stored; the frontend sends the recent turns each time.
    """

    throttle_classes = [AssistantThrottle]
    throttle_message = "You are asking very quickly. Please wait a minute and try again."

    def post(self, request):
        payload = ChatSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        if not slots.acquire(blocking=False):
            return Response({"detail": BUSY}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        try:
            result = agent.run_agent(
                request.user, payload.validated_data["message"], payload.validated_data["history"],
                language=payload.validated_data["language"],
            )
        except Exception:
            # Ollama not running, model not pulled, timeout, ...
            logger.exception("Assistant request failed")
            return Response({"detail": UNAVAILABLE}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        finally:
            slots.release()
        return Response({"reply": result["reply"], "tour": result["tour"]})
