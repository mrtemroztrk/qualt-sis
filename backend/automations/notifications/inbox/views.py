from rest_framework.decorators import api_view
from rest_framework.response import Response

from automations.models import Notification


@api_view(["GET", "POST"])
def inbox(request):
    notices = Notification.objects.filter(recipient=request.user)
    if request.method == "POST":
        notices.filter(read=False).update(read=True)
    return Response([{
        "id": item.pk, "message": item.message, "created_at": item.created_at, "read": item.read,
        "category": item.event.split(":", 1)[0],
    } for item in notices[:100]])
