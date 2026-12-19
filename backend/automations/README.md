# Academic automations

Open **General → Automation Center** after signing in. The page lives in
[`frontend/src/pages/automations`](../../frontend/src/pages/automations).
The Django app owns its tables, API, scheduled jobs and tests. Existing course,
grade, registration and outcome modules remain the source of academic records.

[Türkçe ekran ve kod haritası](KOD_HARITASI.md) · [Card registry](../../frontend/src/pages/automations/registry.js)

## Run locally

Start in `backend/` with the ignored `.env` configured as in the
[demo guide](../../docs/DEMO.md). Wait for PostgreSQL to accept connections on a fresh database.
This sequence builds the UI and starts the automations without needing a GPU or Ollama.

```bash
docker compose up -d db redis
docker compose build web worker scheduler
docker compose run --rm --no-deps web python manage.py migrate
docker compose run --rm --no-deps frontend
docker compose up -d --no-deps web worker scheduler
docker compose exec web python manage.py run_automations
```

Open `http://localhost:8000/` or use the configured `WEB_PORT`. For the optional
assistant, follow the [assistant setup](../assistant/README.md). The student tool
`get_my_progress` calls the same authenticated progress view as the page.

Use one scheduler. Celery Beat sends tasks through Redis to the worker. PostgreSQL
holds the resulting records. No Redis port is published to the host.
[Jobs](jobs.py) defines the schedules.

| Interval | Operation |
| --- | --- |
| 60 seconds | Expire offers, promote waiting students, check registration decisions and send deadline reminders |
| 5 minutes | Evaluate progress, refresh reports, check department coverage and send revision reminders |
| Monday 08:00 Istanbul | Send one in-app digest to eligible accounts with pending items |

The digest screen reads live data from now to the next Monday at midnight in Istanbul.
For a separate manual digest run on a demo database, use
`docker compose exec web python manage.py run_automations --job digest`.
This contacts all eligible accounts through the app inbox. A second run does
not duplicate an existing digest for the same account and week.

Run `docker compose logs --tail=30 scheduler worker` to check delivery. Restart
the worker and scheduler after changing Python code. The management command
`run_automations` runs the seven regular checks once in the foreground, including real writes.
Use it on a test database to demonstrate a change without waiting. Refresh the
tab after a task finishes. All reminders go to the in-app Inbox.

## What to show in a code review

Find a card in [registry.js](../../frontend/src/pages/automations/registry.js).
For each category and feature, look under the same path in
`backend/automations/` and `frontend/src/pages/automations/`. The
[code map](KOD_HARITASI.md) links every screen to its API, service and test.

[urls.py](urls.py) lists routes. Each feature has its own views. The shared
[access.py](access.py) checks section scope. Registration calls `claim_seat`
inside the existing transaction after locking the student and section.
The catalog and quota editor count unexpired offers as occupied seats. Changing
a course or term is blocked while students are waiting. The frontend entry
point is [navigation.js](../../frontend/src/navigation.js).

## API and permissions

All paths start with `/api/automations/` and require the normal JWT and a completed
first password change. The server checks ownership independently of the UI.

| Path | Method | Access and behavior |
| --- | --- | --- |
| `inbox/` | GET, POST | Latest 100 personal messages. The category links each notice to the appropriate screen. POST marks personal messages read. |
| `digest/` | GET | Upcoming exams, registration deadlines and other personal tasks for the current campus week. |
| `matrix/?department=<id>` | GET | HEAD for own department, ADMIN for any. Each cell contains active LO links and their relative weights. |
| `runs/` | GET | ADMIN only. Ten latest requests per job, status, duration inputs, processed records and new notices. |
| `runs/<key>/` | POST | ADMIN only. Enqueue an allowlisted job. Returns 202, 409 if already active or 503 if the queue is unavailable. |
| `progress/` | GET | Students see themselves, advisors their advisees, heads also their department, admins all. |
| `policies/` | GET, PUT | HEAD for own department, ADMIN for any. Send `{"department":1,"risk":50,"target":70,"minimum":2}`. |
| `sections/`, `sections/<id>/` | GET | Students see approved weeks and scheduled assessments. Staff see taught or managed sections and reports. |
| `sections/<id>/report/pdf/`, `sections/<id>/report/xlsx/` | GET | Authorized staff download the current aggregate report. |
| `sections/<id>/syllabus/preview/` | POST | Staff upload a multipart `file`. The server returns an editable draft and keeps no PDF. |
| `sections/<id>/syllabus/apply/` | POST | Confirm `weeks`, `components`, `outcomes`. Omit items outside your permissions. |
| `exams/<component_id>/` | POST, PUT, DELETE | Assigned instructor previews, saves or clears a date. Send `starts_at` in ISO 8601 with time zone and `minutes` from 1 to 360. |
| `calendar/` | GET | Upcoming assessments in approved sections for students or personally taught sections for teaching staff. |
| `calendar/download/` | GET | Same scope as the calendar. Returns a private .ics snapshot with UTC dates. |
| `advising/` | GET | Students see their current form status. Advisors see their pending submissions, including those still pending after closing. |
| `revision/` | GET | Students see individual LO scores. Teaching staff see measured and below-target counts for their own classes. |
| `waitlist/` | GET, POST | Students see requests and full sections during enrollment. Send `{"section":1}` to join. Eligibility is checked on submission. |
| `waitlist/<entry_id>/` | POST, DELETE | Accept an active personal offer, or decline and leave. |

## Rehearse with test accounts

1. **Course setup.** Choose an empty section. Under Import a syllabus, import a
   searchable PDF with one item per line as shown below. The assigned instructor
   saves assessments. A department head saves outcomes for their own mandatory
   courses, and ADMIN can save outcomes for any course. Either can save weekly
   topics within scope. Remove duplicates before confirming. Existing records
   are preserved. Review the optional keyword-based PO suggestion for each LO.
   Scans, encrypted PDFs, files over 3 MB and documents over 30 pages are unsupported.

   ```text
   LO1: Design a relational database
   LO2: Test queries against expected results
   Week 1: Entities and relationships
   Week 2: Keys and constraints
   Midterm 40%
   Final 60%
   ```

2. **Early warning.** Link assessments to LOs and LOs to POs in Learning outcomes.
   For an approved student, publish 40/100 and 45/100 against the same PO.
   Run the command above. With the defaults, two distinct assessments are
   required. Scores below 50 are at risk, 50 to below 70 are on watch, and
   70 or higher is on track. Missing evidence has its own state. Open My progress
   to inspect the weights. Raise the grades and run again to show recovery.
   Withdrawn evidence hides the affected snapshot until the next review.
3. **Reporting.** Download PDF and Excel. Compare the LO means and target counts
   with the page. Only measured students enter the attainment denominator.
   The worker stores the latest aggregate. The UI and downloads recompute it
   on request. The fixed distribution bands are descriptive. The department
   target controls attainment. University-wide electives use the default target.
4. **Queue.** During an open registration period, fill a one-seat section.
   Two other eligible students join. Release the seat and run one cycle.
   Only the first student can accept. Decline and run again to offer it to
   the second. Offers last up to two hours and end at the current registration
   or add-drop deadline. Acceptance updates a draft that needs advisor approval.
5. **Reminders.** Schedule an assessment within 24 hours. Run twice and check
   for a single reminder. Other triggers include registration closing within
   48 hours, room bookings starting within 30 minutes and unanswered feedback
   sharing requests after 24 hours. The reminder contains no feedback text.
6. **Conflict preview.** In Schedule an exam, choose a date and duration and
   click Check conflicts. Previewing writes nothing. Save a second assessment
   that overlaps the first by 15 minutes. The API checks again on save and
   returns HTTP 409 for an overlap unless the teacher explicitly sends
   `allow_conflicts: true`. Adjacent times are allowed. The check covers
   scheduled assessments and excludes regular classes and room availability.
   Existing dates default to 60 minutes after migration. Both sides get a
   reminder within 24 hours. The missing-grade check waits until the end.
7. **Exam calendar.** Open Exam calendar as the student, inspect the overlap
   and download the file. Move or cancel a future exam as the instructor.
   Check the student's Inbox. Imported calendar files do not sync changes.
   Re-export after edits. See [the exam tests](planning/exam_calendar/tests.py).
8. **Registration.** Submit a draft, run one cycle and open Pending reviews
   as the current advisor. Forms become urgent after 24 hours or within
   24 hours of closing. Return the form with a note, run again and open
   Registration status as the student. The existing Advisor review screen
   still handles decisions. The worker polls current forms and decisions
   from the last 24 hours. Intermediate states between runs can be missed.
   See [the advising tests](planning/registration_tracker/tests.py).
9. **Revision.** Schedule a final within seven days. Link it to two LOs
   measured by an earlier published quiz. Set the department target between
   the two scores. The student's Revision plan highlights the lower result.
   Class revision ranks topics by the number below target and excludes
   unmeasured students. The worker sends one reminder per scheduled time to
   each student with a below-target topic and to the instructor if anyone
   needs revision. See [the revision tests](academic/revision_planner/tests.py).

## Run history

ADMIN can open Run history and expand a job. A request can come from Beat,
the management command or the Run now button. The manual action needs Redis
and a running worker. It executes the same handler as the scheduled version.
The database reserves one active request per job. On the next request, a queue
wait of 15 minutes or a running time of one hour is treated as a timeout.
Check worker logs before retrying a long-running task. A timeout does not
terminate the original process.

Processed counts refer to the records examined by that job, such as sections
for reports, accounts for the digest and exams for revision reminders.
The notice count tracks new inbox entries linked to that specific run.
Only the latest ten requests per job are displayed. Historical rows remain
in PostgreSQL. Consider a retention policy before a long-term deployment.

## Tests

```bash
docker compose exec web python manage.py test automations
docker compose exec web python manage.py makemigrations --check --dry-run
```

The test suite uses Django's separate PostgreSQL test database. The database
user needs permission to create it. The scheduled review scans every active
student and section. Measure its duration on representative data before sizing
a production deployment.
