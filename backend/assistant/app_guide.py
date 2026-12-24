"""What the assistant knows about the QUALT app itself.

Menu, page and button names are written as [English label]. localize() swaps them for
the name shown on the user's screen (labels.py holds the Turkish ones), so the
assistant never has to translate a name itself. A line that starts with @ROLE (or
@ROLE,ROLE) is shown only to those roles; for_role() drops the others.

PAGES mirrors frontend/src/navigation.js (menu group, label, roles). Keep the two in
step when a page is added, renamed or its roles change. TOPICS are short, verified
facts and click-by-click steps that use the exact button names. The model
reads only these facts, so anything not written here is something it should say it
does not know. Write them as plain text: no Markdown, no URLs.
"""

import re

from .labels import TURKISH

ALL = None

# (menu group, menu label, roles that can open it or ALL, what the page is for)
PAGES = [
    ("[General]", "[Automation Center]", ALL, "extra tools as cards on one page, e.g. exam calendar and progress"),
    ("[General]", "[Overview]", ALL, "start page with the latest official announcements and shortcuts"),
    ("[General]", "[Announcements]", ALL, "official notices and the student board"),
    ("[General]", "[Course catalog]", ALL, "all course sections of a term with hours, instructor and free seats"),
    ("[Course and term operations]", "[Course registration]", ["STUDENT"], "build this term's course form and send it to your advisor"),
    ("[Course and term operations]", "[Weekly schedule]", ["STUDENT"], "timetable of your last approved course form"),
    ("[Course and term operations]", "[Library]", ["STUDENT"], "reserve a study room by the hour"),
    ("[Course and term operations]", "[My teaching]", ["INSTRUCTOR", "HEAD"], "sections you teach and their student lists"),
    ("[Course and term operations]", "[Advisor review]", ["INSTRUCTOR", "HEAD"], "approve or return your advisees' course forms"),
    ("[Course and term operations]", "[Grades]", ["STUDENT", "INSTRUCTOR", "HEAD"], "students see published scores; instructors enter and publish grades"),
    ("[Academic]", "[Program outcomes]", ALL, "the department's program outcomes (PO); HEAD and ADMIN add and edit them"),
    ("[Academic]", "[Learning outcomes]", ALL, "course learning outcomes (LO), their links, and PO score profiles"),
    ("[Forms and feedback]", "[Private feedback]", ALL, "private feedback between students and instructors or heads"),
    ("[Forms and feedback]", "[Sharing permissions]", ALL, "requests to turn a feedback into a public discussion"),
    ("[Forms and feedback]", "[Discussions]", ALL, "published discussions with comments and polls"),
    ("[Forms and feedback]", "[Notifications]", ALL, "in-app notifications"),
    ("[Management]", "[Academic management]", ["HEAD", "ADMIN"], "courses, sections and term plans; ADMIN also terms and departments"),
    ("[Management]", "[Library management]", ["ADMIN"], "study rooms, all reservations and library bans"),
    ("[Management]", "[User accounts]", ["ADMIN"], "create accounts one by one or from an Excel or CSV file, and set department, advisor and class year"),
    ("[Account]", "[My account]", ALL, "account details and password change"),
]

TOPICS = {
    "account": """\
Sign in with your school email. A new account gets a system-generated password and must change it at first sign-in.
Change password: left menu [Account] > [My account] > [Change password].
Forgotten password: on the sign-in page press [Forgot password?], enter your account email, then open the link in the email and set a new password. If no email arrives, ask the system ADMIN.
Department, advisor and class year are set by the ADMIN in [User accounts]. Users cannot change them.
Dark or light mode: the sun or moon icon in the top bar. The language button is next to it.""",

    "registration": """\
Students register for course sections, not courses, during the term's registration or add-drop window. An advisor then approves the form.
@STUDENT Steps:
@STUDENT 1. Open [Course and term operations] > [Course registration].
@STUDENT 2. Check [Your term plan] and [Retake courses].
@STUDENT 3. In [Available sections] press [Add course] for each section you need.
@STUDENT 4. Press [Submit to advisor] and wait for the advisor's decision.
@STUDENT If the form was returned: open [Course registration], read the advisor's note under [Your selection], change the courses and press [Submit to advisor] again. Do not start a new form.
@STUDENT Remove a course from the form with the trash icon on its row.
Rules: a seat is taken when a section is added. Limits are the quota, the term credit and ECTS limit (default 24 credits, 30 ECTS) and no time clashes. A mandatory course whose prerequisite is not passed is locked.
Retake (alttan ders) means a mandatory course you failed in an earlier class year. Is it required? Yes, if the course is open this term. No, if it is not open this term.
A retake may clash with other courses and does not count toward the credit limit.
@STUDENT Your retakes are listed under [Retake courses] on the [Course registration] page.
In add-drop, any change sends the form back to draft, so it needs a new approval. [Weekly schedule] shows the last approved form until then.
@STUDENT For a full section, open [General] > [Automation Center] > [Waitlist]. Accept a seat before the deadline and submit the updated draft for approval.
@STUDENT Track the form under [General] > [Automation Center] > [Registration status].
@INSTRUCTOR,HEAD As an advisor: open [Course and term operations] > [Advisor review], then press [Approve] or [Return for changes] on the form (a note is required to return). Waiting forms are also under [General] > [Automation Center] > [Pending reviews].
The advisor of a student is set by the ADMIN in [User accounts].""",

    "grades": """\
@STUDENT [Course and term operations] > [Grades] shows only published scores and the running course average. Unpublished scores are hidden.
@STUDENT You cannot change or correct a grade and there is no button for it. Only the section's instructor can. For a wrong grade, contact the instructor of the course.
Course average is the weighted average of the graded components (score divided by max score, times 100).
@INSTRUCTOR,HEAD Only the section's own instructor can enter or change its grades.
@INSTRUCTOR,HEAD Steps:
@INSTRUCTOR,HEAD 1. Open [Course and term operations] > [Grades] and press [Manage grades] on the section (şube).
@INSTRUCTOR,HEAD 2. Press [Add component] and set name, type and weight (e.g. midterm 30, project 20, final 50).
@INSTRUCTOR,HEAD 3. Press [Enter grades]. To use Excel instead, press the download icon ([Download template]), fill the file in and press [Import CSV].
@INSTRUCTOR,HEAD 4. Press [Publish] so students can see the scores. Weights must total exactly 100 to publish.
@ADMIN The ADMIN has no grades page. Only the section's instructor can enter or change grades.
There is no GPA or transcript page.""",

    "outcomes": """\
How scores are calculated: exam scores give a score for each learning outcome (LO) the exam measures, and LO scores give program outcome (PO) scores. Both steps are weighted averages of what has been graded.
@STUDENT Your PO scores are on [Academic] > [Learning outcomes]. The calculation behind each score is under [General] > [Automation Center] > [My progress].
An outcome nothing has measured yet shows no score, not zero.
@INSTRUCTOR,HEAD,ADMIN Who does what: HEAD defines POs, and the LOs, LO-to-PO links and exam-to-LO links of their department's mandatory courses. ADMIN can do all of this for every course. Instructors only link their own section's grading components to LOs.
@INSTRUCTOR Link exams to LOs: [Academic] > [Learning outcomes] > press [Open outcome matrix] on the section (şube) > press the chain icon ([Edit component links]) on the exam's row, give weights and save.
@HEAD,ADMIN The [Learning outcomes] page has three tabs: [Course outcomes], [Section matrices] and [Student profiles].
@HEAD,ADMIN Create POs: [Academic] > [Program outcomes] > [Add outcome] (ADMIN also picks the department).
@HEAD,ADMIN Create an LO: [Academic] > [Learning outcomes] > [Course outcomes] tab, choose the course, press [Open course], then [Add learning outcome]. ADMIN can narrow the list with [Course type] and [Department].
@HEAD,ADMIN Link an LO to POs: press the chain icon ([Program outcome links]) on the LO's row, give a weight (1 to 100) and [Save links]. A mandatory course links only to its own department's POs.
@HEAD,ADMIN Link exams to existing LOs: [Academic] > [Learning outcomes] > [Section matrices] tab, choose the term, press [Open managed matrix] on the section (şube), then the chain icon ([Edit component links]) on the exam's row, give weights and save.
@HEAD,ADMIN See a student's PO scores: [Student profiles] tab > [Open profile].
@INSTRUCTOR,HEAD,ADMIN Grading components must exist first (instructors add them in [Grades]). [General] > [Automation Center] > [Section reports] has checks and downloads.""",

    "library": """\
Only students can book. Whole study rooms, one-hour slots, open 24/7, Istanbul time.
@STUDENT Steps: [Course and term operations] > [Library] > choose the room and date > [Check availability] > pick a free hour > confirm. Cancel from [My reservations] > [Cancel reservation].
Limits: at most 2 hours per day and 5 hours per booking week (the week starts Monday 07:00), across all rooms.
A started reservation cannot be cancelled. Students see only their own reservations. There is no way to see a friend's reservation.
@ADMIN You manage rooms, reservations and bans in [Management] > [Library management].""",

    "announcements": """\
Everyone can read both channels: [Official] and [Student community].
@STUDENT You cannot post in [Official]; only instructors, heads and the ADMIN can. You can post in the [Student community] tab: [General] > [Announcements] > [Student community] > [New announcement].
@INSTRUCTOR,HEAD,ADMIN Post an official announcement: [General] > [Announcements] > [Official] tab > [New announcement].
A post can be a draft, published or archived. Only its author can edit it. No comments, likes or attachments.""",

    "feedback": """\
@STUDENT Steps: [Forms and feedback] > [Private feedback] > [New feedback], then choose an instructor, the department heads, or both.
Not fully anonymous: recipients do not see the name by default, but the system ADMIN can always see who wrote it.
Recipients reply in the same conversation. Only the student can delete their feedback.
An instructor can ask to publish it as a discussion. The student answers in [Sharing permissions]: approve, reject or set conditions. Published ones appear in [Discussions], with comments and an optional poll.""",

    "management": """\
Only HEAD and ADMIN can manage courses, sections and term plans. Only the ADMIN can create accounts, terms and departments.
@HEAD,ADMIN [Management] > [Academic management] has a tab for each. The add button is at the top right of the tab; the pencil icon edits a row and the trash icon deletes it.
@ADMIN You add terms ([Add term]: registration and add-drop dates, credit limits), departments ([Add department]), elective courses and their sections.
@HEAD You add your department's mandatory courses ([Add course]) and sections ([Add section], with instructor, quota and meeting times).
@HEAD,ADMIN Term plans ([Add term plan]): which mandatory courses and how many electives a class year takes in a term. Only ADMIN chooses which electives are offered.
@ADMIN One account: [Management] > [User accounts] > [Create account], fill in the email, name and role, and save. The new user gets a generated password by email.
@ADMIN Many accounts: [Management] > [User accounts], under [Import accounts from Excel or CSV] press [Download template], write one person per row, press [Choose file], check the rows, then create them. Up to 500 rows per file.
@ADMIN Change department, advisor or class year: enter the account record number in [User accounts] and press [Find account].""",

    "automation_center": """\
[Automation Center] is a page under [General] in the left menu. Its tools are cards on that page: open the page, then press the card.
@STUDENT,INSTRUCTOR,HEAD Exam dates: [General] > [Automation Center] > [Exam calendar]. It can also be downloaded.
@STUDENT [Revision plan]: what to review before an exam. [My progress]: how your scores lead to program outcomes, and warnings. [Waitlist]: a place in line for a full section. [Registration status]: where your form is.
@INSTRUCTOR,HEAD [Schedule an exam]: set your exam dates and check overlaps. [Class revision]: what the class should review. [Pending reviews]: forms waiting for you.
@INSTRUCTOR,HEAD,ADMIN [Section reports]: checks and downloads for a section.
@HEAD,ADMIN [Curriculum matrix]: which course supports which program outcome.
@ADMIN [Run history]: when background jobs ran and whether they succeeded.
[Inbox]: new events that concern you.""",

    "not_in_app": """\
Users never need files, code, a .env file, API keys, servers or a terminal. Everything is done on the app's pages in the browser.
@STUDENT Grades are on [Course and term operations] > [Grades]. No file is needed to see them.
Not in this app: attendance page, GPA or transcript, tuition or payments (ask the university, there is no page for it), email inbox, direct messages between students.
The assistant only reads information. It cannot register you, change grades, book rooms or edit anything; the user does it on the page.
@STUDENT To register for a course yourself: [Course and term operations] > [Course registration] > [Add course].""",
}

# What each topic answers; the model reads these to choose the topics for a question.
TOPIC_HINTS = {
    "account": "signing in, forgotten or changed password, own department and advisor, dark mode, language",
    "registration": "registering for courses, term plan, retakes (alttan ders), credits, quota, waitlist, sending the form to the advisor, a returned form, approving forms, weekly schedule",
    "grades": "seeing, entering (not girme), correcting or publishing scores of a midterm (vize), final or project, course average, GPA",
    "outcomes": "learning outcomes (öğrenim çıktısı), program outcomes (program çıktısı): adding them, their scores, linking exams to them, section matrix",
    "library": "study rooms, reservations, hour limits, other people's reservations",
    "announcements": "reading or writing announcements and student posts",
    "feedback": "private feedback, anonymity, sharing it, discussions",
    "management": "creating user accounts, adding courses, sections (şube), terms (dönem), term plans (dönem planı), departments",
    "automation_center": "where the exam calendar (sınav takvimi) or exam dates are, revision plan, inbox, reports. Not for entering grades or linking exams",
    "not_in_app": "payments, attendance, transcripts, files or keys such as .env, asking the assistant to do something",
}

TOPIC_NAMES = ", ".join(TOPICS)


def for_role(text, role):
    """Keep the lines meant for `role`: '@STUDENT ...' lines are only for students.

    Without this the model tells students to press their advisor's or instructor's buttons.
    """
    lines = []
    for line in text.splitlines():
        if line.startswith("@"):
            roles, _, line = line[1:].partition(" ")
            if role not in roles.split(","):
                continue
        lines.append(line)
    return "\n".join(lines)


def localize(text, language):
    """Replace every [English label] with the name shown on screen in `language`."""
    names = TURKISH if language == "tr" else {}
    return re.sub(r"\[([^\]]+)\]", lambda match: names.get(match.group(1), match.group(1)), text)


def pages_for(role, language="tr"):
    """Menu pages the role can open, as 'Group > Page: purpose' lines."""
    return localize("\n".join(
        f"{group} > {label}: {purpose}"
        for group, label, roles, purpose in PAGES
        if roles is ALL or role in roles
    ), language)


def guide_text(topic, role, language="tr"):
    topic = (topic or "").strip().lower()
    if topic == "pages":
        return "Left menu pages this user can open:\n" + pages_for(role, language)
    if topic in TOPICS:
        return localize(for_role(TOPICS[topic], role), language)
    return f"Unknown topic. Choose one of: pages, {TOPIC_NAMES}."
