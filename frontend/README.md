# QUALT frontend (React + Vite)

The student information system interface. It talks only to the Django API under
`/api/...` and keeps the same screens, roles and rules as the earlier single-file
version.

## Run

| Goal | Command (inside `frontend/`) | Open |
| --- | --- | --- |
| Install packages (once) | `npm install` | |
| Development with live reload | `npm run dev` | http://localhost:5173 |
| Production build for Django | `npm run build` | http://localhost:8000 |

- `npm run dev` needs the backend on port 8000 (`docker compose up -d` in
  `backend/`). Vite forwards every `/api` request there, so no CORS setup is
  needed. Use `QUALT_BACKEND=http://localhost:8010 npm run dev` for another port.
- `npm run build` writes `dist/`. Django serves `dist/index.html` for every
  non-API URL and `dist/assets/*` for the JS/CSS files.
- With Docker, the `frontend` service in `backend/docker-compose.yml` runs the
  build automatically before `web` starts.

## Folder structure

```
frontend/
├── index.html              Vite entry page (only <div id="root">)
├── vite.config.js          dev server port + /api proxy
├── package.json
└── src/
    ├── main.jsx            mounts <App> with the router and auth provider
    ├── App.jsx             login screen or signed-in routes
    ├── navigation.js       every page: URL, menu label, allowed roles, component
    ├── api/
    │   ├── client.js       request(), all(), download(): JWT + auto refresh, errors
    │   └── session.js      current tokens, kept outside React for the client
    ├── context/
    │   ├── AuthContext.jsx       sign in, forced password change, sign out, is(role)
    │   ├── AppStateContext.jsx   terms, selected term, departments, remembered tabs
    │   ├── DialogContext.jsx     shared dialog: openModal(), editor(), confirmAction()
    │   └── PageContext.jsx       reload() current page, page-level error
    ├── hooks/useLoad.js    load data when dependencies change
    ├── components/
    │   ├── layout/         Header (theme, sign out), Layout (grouped side menu)
    │   ├── ui/             Card, Badge, DataTable, Tabs, ActionButton, Paged, Loading
    │   ├── forms/          field specs (fields.js), Field, MeetingsField, FormEditor
    │   └── academic/       TermGate (term picker), SectionCard, Roster
    ├── pages/
    │   ├── auth/           LoginPage
    │   ├── general/        Overview, Announcements, Catalog
    │   ├── student/        Registration, Schedule, Library
    │   ├── teaching/       Teaching, Advisor
    │   ├── grades/         Grades, GradeSheet
    │   ├── academic/       ProgramOutcomes, LearningOutcomes
    │   ├── feedback/       Feedback, Sharing, Discussions, Notifications (+ details)
    │   ├── management/     Management, LibraryAdmin, Users
    │   └── account/        Profile
    ├── utils/              format helpers (dates, names), safe localStorage
    └── styles/app.css      all styles, light and dark theme
```

## Adding a page

1. Create the component in the right `src/pages/<group>/` folder.
2. Add it to `PAGES` in `src/navigation.js` with its URL and roles.
3. Add its id to a group in `menuGroups()` so it appears in the menu.

## Forms

Dialog forms are described with field specs and opened through `useDialog()`:

```jsx
const { editor } = useDialog();

editor(
  'New study room',
  [F('name', 'Room name', 'text', { max: 80 }), check('is_active', 'Active', true)],
  {},                                                // initial values
  values => request('/api/library/admin/rooms/', 'POST', values)
);
```

After a successful save the dialog closes and the page reloads. Backend
validation errors appear under the matching field.
