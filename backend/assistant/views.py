import logging

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import agent
from .serializers import ChatSerializer

logger = logging.getLogger(__name__)

UNAVAILABLE = "The assistant is not available right now. Please try again later."


class AssistantChatView(APIView):
    """POST {message, history: [{role, content}, ...], language: "tr"|"en"} -> {reply, tour}.

    `tour` is the id of a guided tour the frontend can offer (see tours.py), or null.

    Uses the default permissions: signed in and password already changed.
    The chat is not stored; the frontend sends the recent turns each time.
    """

    def post(self, request):
        payload = ChatSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        try:
            result = agent.run_agent(
                request.user, payload.validated_data["message"], payload.validated_data["history"],
                language=payload.validated_data["language"],
            )
        except Exception:
            # Ollama not running, model not pulled, timeout, ...
            logger.exception("Assistant request failed")
            return Response({"detail": UNAVAILABLE}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({"reply": result["reply"], "tour": result["tour"]})
