from rest_framework.decorators import api_view
from rest_framework.response import Response
from automations.planning.exam_calendar.services import upcoming
from .services import groups, review_rows


@api_view(["GET"])
def plan(request):
    user = request.user
    student = user if user.role == "STUDENT" else None
    result = []
    for exam, target, _, scores in groups(upcoming(user), student):
        result.append({
            "id": exam.pk, "section": str(exam.component.section), "name": exam.component.name,
            "start": exam.starts_at, "target": target,
            "topics": review_rows(exam, scores, target, student.pk if student else None),
        })
    return Response(result)
