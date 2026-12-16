"""Guided tours the assistant may offer.

The steps of each tour live in the frontend (frontend/src/tours/tours.js), because
they point at elements on the pages. Here are only their ids, who may take them and
the description the model reads to pick one. Saying what a tour is NOT for
keeps the model from offering it for nearby questions. Keep the ids in step with tours.js.
"""

TOURS = {
    "create_learning_outcome": {
        "roles": ["HEAD", "ADMIN"],
        "description": (
            "Create a learning outcome (LO) for a course and link it to program outcomes (PO). "
            "Not for what LOs are or how scores are calculated."
        ),
    },
    "link_exams_to_outcomes": {
        "roles": ["INSTRUCTOR", "HEAD", "ADMIN"],
        "description": (
            "Link a section's exams (grading components) to learning outcomes in the section matrix. "
            "Not for what the matrix is."
        ),
    },
    "course_registration": {
        "roles": ["STUDENT"],
        "description": (
            "Register for courses: add sections to this term's registration form and submit it to the advisor. "
            "Not for seeing grades, the schedule or course information."
        ),
    },
    "library_booking": {
        "roles": ["STUDENT"],
        "description": (
            "Reserve a library study room for an hour. "
            "Not for limits, cancelling or past reservations."
        ),
    },
}


def tours_for(role):
    return {tour_id: tour for tour_id, tour in TOURS.items() if role in tour["roles"]}
