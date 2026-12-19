"""What the assistant knows about the QUALT app itself.

PAGES mirrors frontend/src/navigation.js (menu group, label, roles). Keep the two in
step when a page is added, renamed or its roles change. TOPICS are short, verified
facts and click-by-click steps that use the exact button names on screen. The model
reads only these facts, so anything not written here is something it should say it
does not know. Write them as plain text: no Markdown, no URLs.
"""

ALL = None

# (menu group, menu label, roles that can open it or ALL, what the page is for)
PAGES = [
    ("General", "Automation Center", ALL, "Inbox and progress. Students and teachers have exam calendars and revision plans. Students can join a waitlist. Staff can review section reports and import a syllabus. Heads and admins can open Curriculum matrix. Only admins see Run history."),
    ("General", "Overview", ALL, "start page with the latest official announcements and shortcuts"),
    ("General", "Announcements", ALL, "official notices and the student board"),
    ("General", "Course catalog", ALL, "all course sections of a term with hours, instructor and free seats"),
    ("Course and term operations", "Course registration", ["STUDENT"], "build this term's course form and send it to your advisor"),
    ("Course and term operations", "Weekly schedule", ["STUDENT"], "timetable of your last approved course form"),
    ("Course and term operations", "Library", ["STUDENT"], "reserve a study room by the hour"),
    ("Course and term operations", "My teaching", ["INSTRUCTOR", "HEAD"], "sections you teach and their student lists"),
    ("Course and term operations", "Advisor review", ["INSTRUCTOR", "HEAD"], "approve or return your advisees' course forms"),
    ("Course and term operations", "Grades", ["STUDENT", "INSTRUCTOR", "HEAD"], "students see published scores; instructors enter and publish grades"),
    ("Academic", "Program outcomes", ALL, "the department's program outcomes (PO); HEAD and ADMIN add and edit them"),
    ("Academic", "Learning outcomes", ALL, "course learning outcomes (LO), their links, and PO score profiles"),
    ("Forms and feedback", "Private feedback", ALL, "private feedback between students and instructors or heads"),
    ("Forms and feedback", "Sharing permissions", ALL, "requests to turn a feedback into a public discussion"),
    ("Forms and feedback", "Discussions", ALL, "published discussions with comments and polls"),
    ("Forms and feedback", "Notifications", ALL, "in-app notifications"),
    ("Management", "Academic management", ["HEAD", "ADMIN"], "courses, sections and term plans; ADMIN also terms and departments"),
    ("Management", "Library management", ["ADMIN"], "study rooms, all reservations and library bans"),
    ("Management", "User accounts", ["ADMIN"], "create accounts and set department, advisor and class year"),
    ("Account", "My account", ALL, "account details and password change"),
]

TOPICS = {
    "account": """\
Sign in with your school email. A new account gets a system-generated password and must change it at first sign-in.
Change password: left menu Account > My account > Change password.
Forgot password is not available online. Ask the system ADMIN to reset it.
Department, advisor and class year are set by the ADMIN in User accounts. Users cannot change them.
Dark or light mode: the toggle in the top bar.""",

    "registration": """\
Students register for course sections, not courses, during the term's registration or add-drop window.
Steps for a student:
1. Open Course and term operations > Course registration.
2. Check Your term plan and Retake courses.
3. In Available sections press Add course for each section you need.
4. Press Submit to advisor.
5. Wait for the advisor. If the form is returned, read the advisor's note, fix it and submit again.
Rules: a seat is taken when you add a section. Limits are the quota, the term credit and ECTS limit (default 24 credits, 30 ECTS) and no time clashes. A mandatory course whose prerequisite you have not passed is locked.
Retakes (alttan ders): a failed mandatory course from a lower class year that is open this term is required on the form. It may clash with other hours and does not count toward the credit limit.
In add-drop, any change sends the form back to draft, so it needs a new approval. Weekly schedule shows the last approved form until then.
For a full section, open General > Automation Center > Waitlist. Accept a seat before the deadline and submit the updated draft for approval.
Students can track the form under General > Automation Center > Registration status. Advisors see Pending reviews.
Advisors (instructors and heads): Course and term operations > Advisor review, then Approve or Return for changes (a note is required to return).
The advisor of a student is set by the ADMIN in User accounts.""",

    "grades": """\
Students: Course and term operations > Grades shows only published scores and the running course average. Unpublished scores are hidden.
Course average is the weighted average of the graded components (score divided by max score, times 100).
Only the section's instructor can enter or change grades. Students cannot. For a wrong grade, contact the instructor.
Steps for an instructor:
1. Open Course and term operations > Grades and press Manage grades on the section.
2. Press Add component and set name, type and weight (e.g. Midterm 30, Project 20, Final 50).
3. Press Enter grades, or Download template, fill it in Excel and press Import CSV.
4. Press Publish so students can see the scores. Weights must total exactly 100 to publish.
There is no GPA or transcript page.""",

    "outcomes": """\
Idea: exam score > grading component > learning outcome (LO) > program outcome (PO). Scores are weighted averages of what has been graded.
Who does what: HEAD defines POs, and the LOs, LO-to-PO links and exam-to-LO links of their department's mandatory courses. ADMIN can do all of this for every course, mandatory or elective. Instructors only link their own section's grading components to LOs.
The Learning outcomes page has three tabs for HEAD and ADMIN: Course outcomes, Section matrices and Student profiles.
Steps for HEAD or ADMIN:
1. Create POs: Academic > Program outcomes > Add outcome (ADMIN also picks the department).
2. Create LOs: Academic > Learning outcomes > Course outcomes tab, choose the course and press Open course, then Add learning outcome. ADMIN can first narrow the list with the Course type and Department filters.
3. Link each LO to POs: on the LO press Program outcome links, give a weight (1 to 100) and Save links. A mandatory course links only to its own department's POs.
4. Link exams to LOs: Section matrices tab (ADMIN can filter by Course type and Department), choose the term, press Open managed matrix on a section, then Edit component links on each component.
5. See a student's PO scores: Student profiles tab > Open profile.
Steps for an instructor: Academic > Learning outcomes > Open outcome matrix on a section > Edit component links.
Students see their own PO scores on Academic > Learning outcomes. An outcome nothing has measured yet shows no score, not zero.
General > Automation Center > My progress explains each student's own PO scores and alerts. Staff can open Section reports for checks and downloads.
Grading components must exist first (instructors add them in Grades).""",

    "library": """\
Only students can book. Whole study rooms, one-hour slots, open 24/7, Istanbul time.
Steps: Course and term operations > Library > Check availability > pick a free hour > confirm. Cancel from My reservations > Cancel reservation.
Limits: at most 2 hours per day and 5 hours per booking week (the week starts Monday 07:00), across all rooms.
A started reservation cannot be cancelled. You see only your own reservations, never other students'.
ADMIN manages rooms, reservations and bans in Management > Library management.""",

    "announcements": """\
Two campus-wide channels: Official (instructors, heads and ADMIN write) and the Student board (students write). Everyone can read both.
Steps: General > Announcements > New announcement in the channel your role can write.
A post can be a draft, published or archived. Only its author can edit it. No comments, likes or attachments.""",

    "feedback": """\
Students: Forms and feedback > Private feedback > New feedback, then choose an instructor, the department heads, or both.
It is anonymous to the recipients by default, but the system ADMIN can always see who wrote it.
Recipients reply in the same conversation. Only the student can delete their feedback.
An instructor can ask to publish it as a discussion. The student answers in Sharing permissions: approve, reject or set conditions. Published ones appear in Discussions, with comments and an optional poll.""",

    "management": """\
Academic management (HEAD and ADMIN):
ADMIN: Add term (registration and add-drop dates, credit limits), Add department, elective courses and their sections.
HEAD: their department's mandatory courses (Add course) and sections (Add section, with instructor, quota and meeting times).
Term plans (Add term plan): which mandatory courses and how many electives a class year takes in a term. Only ADMIN chooses which electives are offered.
User accounts (ADMIN): Create account for a new user, or Find account to set department, advisor and class year. The new user gets a generated password.""",

    "not_in_app": """\
Users never need files, code, a .env file, API keys, servers or a terminal. Everything is done on the app's pages in the browser.
Students and teachers can download upcoming assessment dates from General > Automation Center > Exam calendar. The assigned teacher sets dates and checks overlaps in Schedule an exam.
Use Revision plan as a student or Class revision as a teacher to review learning outcomes before the exam.
Not in this app: attendance page, GPA or transcript, tuition or payments, email inbox, direct messages between students, online password reset.
The assistant only reads information. It cannot register you, change grades, book rooms or edit anything.""",
}

TOPIC_NAMES = ", ".join(TOPICS)


def pages_for(role):
    """Menu pages the role can open, as 'Group > Page: purpose' lines."""
    return "\n".join(
        f"{group} > {label}: {purpose}"
        for group, label, roles, purpose in PAGES
        if roles is ALL or role in roles
    )


def guide_text(topic, role):
    topic = (topic or "").strip().lower()
    if topic == "pages":
        return "Left menu pages this user can open:\n" + pages_for(role)
    if topic in TOPICS:
        return TOPICS[topic]
    return f"Unknown topic. Choose one of: pages, {TOPIC_NAMES}."
