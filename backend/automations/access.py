from django.db.models import Q
from courses.models import Section
from learning_outcomes.access import manageable_sections


def staff_sections(user):
    sections = Section.objects.select_related("course", "term")
    if user.role == "ADMIN":
        return sections
    if user.role == "HEAD":
        return sections.filter(Q(instructor=user) | Q(pk__in=manageable_sections(user)))
    if user.role == "INSTRUCTOR":
        return sections.filter(instructor=user)
    return sections.none()


def manages_outcomes(user, section):
    return user.role == "ADMIN" or (
        user.role == "HEAD" and user.department_id is not None
        and section.course.department_id == user.department_id
    )


def teaches(user, section):
    return user.role in ("INSTRUCTOR", "HEAD") and user.pk == section.instructor_id
