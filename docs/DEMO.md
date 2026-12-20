# Local demo and review

## Guided walkthrough on port 5180

The walkthrough has its own Compose project, database and background workers.
Run these commands from the repository root for a fresh local setup.

```bash
(cd frontend && npm ci && npm run build)
docker compose -f backend/compose.demo.yml build web
docker compose -f backend/compose.demo.yml run --rm web python manage.py migrate --noinput
docker compose -f backend/compose.demo.yml run --rm -T web python manage.py shell < backend/scripts/seed_tour_demo.py
docker compose -f backend/compose.demo.yml run --rm web python manage.py run_automations
docker compose -f backend/compose.demo.yml run --rm web python manage.py run_automations --job digest
docker compose -f backend/compose.demo.yml up -d
```

Open [the local demo](http://127.0.0.1:5180/) and sign in with
`demo.student@obs.test` and `DemoPass123!`. Try `zeynep.ak@obs.test` for a new
registration, `cengiz.riva@obs.test` for teaching, `head.cse@obs.test` for department
oversight or `admin.demo@obs.test` for scheduled runs. They share the demo password.
The fixtures run only on an empty demo database. Exam dates and registration
windows are relative to setup time. Email stays in local logs and chat requires
a separate Ollama service. All tours work without chat.

The first visit opens a walkthrough for the signed-in role. The interface starts
in Turkish for Turkish browsers and in English otherwise. Use the header language
button or the flag in the tour to switch both. The choice stays in this browser.
Use **←** and **→** to navigate. Minimize the panel to try a task, then choose
**Resume** and **Return to step**. A page reload requires signing in again and
restores the step. **Esc** closes the tour. Use **Help & guided tour** at the
bottom of the side menu to restart. The tour never submits a form.

### Five-minute walkthrough

1. On the DEMO-3003 overview, select **Refresh demo data**. This action is limited
   to the isolated walkthrough database. It refreshes teaching dates, moves old
   demo finals scheduled at 14:00 forward and tries to book a free Atlas slot.
   It keeps existing grades and study decisions. The booking follows normal limits.
2. Pick a day in the seven-day strip. **Full agenda** can show the rest of the
   campus week or seven calendar days including today, in Istanbul time.
3. In **My progress**, open PO1. The two example outcomes start at 48% and 78%.
   Equal weights give 63%, below the 70% target. Compare the calculation with
   **Automation Center → Revision plan**.
4. In **Daily plan**, try **Another time**, then **Add to plan**. Check the
   agenda and remove the session if desired. Suggestions use approved classes,
   exams, room reservations and confirmed sessions. Only confirmed sessions
   get a 30-minute inbox reminder. The scheduler also checks for new conflicts.
5. Open **Weekly schedule** and download the PDF or import the recurring
   `.ics` file into a calendar. It is a snapshot. Re-export after date changes.
   ADMIN can enter teaching dates in the term editor. If both dates are absent,
   the student chooses them at export time. Undated classes still block study
   suggestions but do not generate dated agenda entries.
6. Sign in as Cengiz to see pending reviews, upcoming exams and class revision
   priorities. Use ADMIN's **Run history** to inspect background task runs.

### Code and API map

- [Study plan](../backend/automations/planning/study_plan/) and
  [React controls](../frontend/src/pages/automations/planning/study_plan/) use
  `GET /api/automations/study/`, `PUT` for preferred hours, `POST` for a decision
  and `DELETE /api/automations/study/<id>/` for a confirmed session.
- [Dashboard components](../frontend/src/pages/automations/components/) reuse
  the digest, progress and revision APIs. `GET /api/automations/digest/?range=next`
  returns the rolling agenda. The default digest uses the campus week.
- [Schedule exports](../backend/course_registration/exports.py) reuse the
  approved timetable for `GET /api/registration/schedule/pdf/?term=<id>&lang=tr`
  and `GET /api/registration/schedule/calendar/?term=<id>`. Optional fallback
  parameters `start` and `end` use YYYY-MM-DD.
- [Interface translations](../frontend/src/i18n/) cover application labels.
  Course titles, instructor content and student messages retain their original language.

Tour text and destinations live in [tours.js](../frontend/src/tours/tours.js).
[TourProvider.jsx](../frontend/src/tours/TourProvider.jsx) handles keyboard controls,
highlighting and routing. The four task IDs match [the assistant registry](../backend/assistant/tours.py).

Use `docker compose -f backend/compose.demo.yml stop` and
`docker compose -f backend/compose.demo.yml start` to keep the data between sessions.

## Standard development setup

The team interface is the React app in `frontend/`. Docker Compose builds it
(`frontend` service, output in `frontend/dist`) before `web` starts, and Django
serves the build at `/` on the same origin as `/api/...`. A separate static server
or frontend port is not needed.

## Start

For background reminders, progress checks and waitlist offers, use the
[automation startup steps](../backend/automations/README.md#run-locally).

From `backend/`, prepare the ignored `.env` using `.env.example`. Fill the database
credentials and leave SMTP settings empty to use console email.

```bash
docker compose up -d db
docker compose run --rm web python manage.py migrate
docker compose up -d --build web
```

Open `http://localhost:8000/`. If that port is occupied, set `WEB_PORT=8010` in
`.env` before starting and open `http://localhost:8010/`. The API uses the same
port automatically. Compose mounts `frontend/` read-only into `web`; local Python
development serves `frontend/dist` after `npm run build` in `frontend/`.

For intentional frontend development on a separate origin, define
`window.QUALT_API_ORIGIN` before the main script and use an origin allowed in the
backend's CORS settings. The normal demo needs no override.
For password-reset links while using the Vite dev server, set
`PASSWORD_RESET_URL=http://localhost:5173/` in `backend/.env`; with the normal
Docker demo, the link opens the app served by Django. When SMTP is not configured,
reset emails (including the link) are printed by Django to the web container log.

## Demo data

On a fresh local database only, start with Poyraz's existing course demo:

```bash
docker compose exec web python manage.py seed_course_demo
docker compose exec -T web python manage.py shell < scripts/seed_demo_features.py
```

`seed_course_demo` resets its demo students' course forms and completion records;
do not rerun it while preserving a rehearsal. `seed_demo_features.py` only adds
missing sample outcomes, rooms, announcements and feedback scenarios. It does
not reset forms, modify existing content, change consent or replace votes, so it
can be rerun without erasing the demo. All sample outcomes are illustrative.

Every course-demo account uses `DemoPass123!`:

| Role | Email | Demo use |
| --- | --- | --- |
| ADMIN | `admin.demo@obs.test` | Departments, user assignments, all feedback audit, library management |
| CSE HEAD | `head.cse@obs.test` | CSE outcomes and feedback; also selected as a teaching recipient |
| EE HEAD | `head.ee@obs.test` | Separate EE outcomes; no unrelated CSE feedback |
| INSTRUCTOR | `cengiz.riva@obs.test` | Advisor review, private feedback, sharing, polls |
| INSTRUCTOR | `elif.sahin@obs.test` | Another instructor's scope and teaching roster |
| STUDENT | `ali.yilmaz@obs.test` | Year 3, retake and blocked prerequisite, sharing decisions |
| STUDENT | `zeynep.ak@obs.test` | Year 3, prerequisite already passed, discussion participation |
| STUDENT | `mehmet.oz@obs.test` | Year 1, independent term plan |

These are local demonstration credentials, not production accounts.

## Rehearsal order

1. ADMIN: show the two departments and their users. Show the two separate PO1
   definitions, feedback audit and library rooms. Do not create real users or
   send real email during the demo.
2. CSE HEAD then EE HEAD: show that each sees their own program outcomes. CSE
   department feedback must not appear for EE HEAD.
3. Ali: inspect the term plan, retake and missing-prerequisite messages. Select
   the required courses and one offered elective; submit to Cengiz. A draft
   section already holds a seat, as documented by the course module.
4. Cengiz: approve the form. Ali's weekly schedule now appears. If Ali changes
   the form in an open window, the last approved schedule stays visible until
   the next approval.
5. Student: compare official announcements with the separate student channel.
6. Ali: reserve and cancel an available full hour in the library. Show the daily
   two-hour and weekly five-hour limits and Monday 07:00 Istanbul reset boundary.
   ADMIN alone manages cancellation and reversible bans.
7. Feedback: show private instructor-only and HEAD-only records, a rejected
   sharing request with continuing private replies, and the published poll.
8. Ali: review the pending teaching-head proposal. Show the exact department,
   anonymity and visibility conditions; counter or approve. CSE HEAD can publish
   only after accepting Ali's conditions. A head who is not the selected teacher
   cannot publish another instructor's feedback.
9. Compare the published discussion as student, selected instructor, relevant
   HEAD and ADMIN. Hidden identities remain hidden outside ADMIN audit, and a
   withdrawn discussion disappears from ordinary feeds.

The grades module and LO/PO score calculations are not part of this demo.

## Before presenting

```bash
docker compose exec web python manage.py migrate --check
docker compose exec web python manage.py makemigrations --check --dry-run
docker compose exec web python manage.py test --noinput
```

Use `docs/DEMO.md` for the scenario and each backend module's README for its API
contract. Take a PostgreSQL backup before applying migrations to an existing
database. Legacy outcomes need explicit ADMIN department assignment; feedback
migration copies known student departments and preserves unknown records for
ADMIN classification. The development server and demo credentials are for local
rehearsal; production deployment is a separate configuration task.
