# AI assistant

A chat assistant built with LangChain. It runs a Qwen model on Ollama and can
only **read** the signed-in user's data. The frontend shows it as a small chat
button in the bottom-right corner (`frontend/src/components/assistant/`).

## How it works

```
AssistantWidget.jsx -> POST /api/assistant/chat/ -> agent.run_agent()
                                                     -> Qwen (Ollama)
                                                     -> tools.py -> existing /api/... views
```

- `views.py`: `POST /api/assistant/chat/` with `{"message": "...", "history": [{"role": "user"|"assistant", "content": "..."}]}`
  returns `{"reply": "..."}`. Signed-in users whose password is changed only. Chats are not stored;
  the frontend sends the last 10 turns each time. If Ollama is down the endpoint returns 503.
- `agent.py`: builds the LangChain agent (`create_agent`) with `ChatOllama` and the system prompt.
  The prompt limits the bot to QUALT, tells it to correct wrong assumptions instead of going along
  with them, to say "I don't know" rather than guess, and to answer in 1-3 sentences. It also lists
  the pages the user's role can open. `num_ctx=8192`: Ollama's default 4096 is too small and would
  silently cut the rules off the start of the prompt.
- `app_guide.py`: what the bot knows about the app. `PAGES` mirrors `frontend/src/navigation.js`;
  `TOPICS` are short facts and click-by-click steps with the exact menu and button names, plus
  `not_in_app` (things QUALT does not have). Write them as plain text: the chat shows no Markdown.
  **Update it when a page or rule changes**, or the bot will give outdated answers.
- `tools.py`: read-only tools. Each one calls an existing API view **as the signed-in user**, so the
  normal permission classes decide what the assistant may see. A student asking for another
  student's grades gets "not available for your role".

| Tool | API it calls | Who gets data |
| --- | --- | --- |
| `get_app_guide` | none, reads `app_guide.py` | everyone (pages filtered by role) |
| `get_my_profile` | `/api/auth/me/` | everyone |
| `list_announcements` | `/api/announcements/<official or student>/` | everyone |
| `list_terms` | `/api/courses/terms/` | everyone |
| `get_my_schedule` | `/api/registration/schedule/` | students |
| `get_my_grades` | `/api/grades/mine/` | students |
| `get_my_teaching_sections` | `/api/courses/my-sections/` | instructors, heads |

## Run

`docker compose up -d --build` in `backend/` also starts an `ollama` service. Download the model once:

```bash
docker compose exec ollama ollama pull qwen3:8b
```

Settings (`.env`): `ASSISTANT_MODEL` (default `qwen3:8b`) and `OLLAMA_BASE_URL`
(default `http://localhost:11434`; Docker sets `http://ollama:11434` for `web`).

The `ollama` service uses the NVIDIA GPU. On a machine without one, delete its
`deploy:` block in `docker-compose.yml`; the model then runs on the CPU, much slower.

## Guided tours

For some how-to questions the bot also offers a "Show me step by step" button. The tour
then highlights one element at a time and moves on when the user clicks it.

- `tours.py`: tour ids, the roles that may take each one and the description the model reads.
- `agent.pick_tour()`: a separate small call next to the answer. A JSON schema limits the model's
  output to `wants_steps` (true/false) and one of the user's tour ids or "none", so it cannot skip
  the choice or invent a tour. The API returns the result as `tour`. (An optional tool for this
  was tried first; the 8B model rarely called it.)
- `frontend/src/tours/tours.js`: the steps. Each step points at an element marked
  `data-tour="..."` and moves on with `click`, `next` (Next button) or `dialog` (when the
  dialog it opened closes). A test checks that both files list the same tours and roles.
- `frontend/src/tours/TourContext.jsx`: draws the highlight and the explanation box.

To add a tour: mark the elements with `data-tour`, add the steps to `tours.js`, add the id,
roles and description to `tours.py`, and add a question for it to `evals/questions.json`.

## Testing the answers

`evals/questions.json` holds 22 test questions: app how-tos, the user's own data, off-topic
questions, wrong assumptions (e.g. "I need a .env file to see my grades") and action requests,
each with the expected behaviour. A judge (the same Qwen model, with thinking on) grades each answer.

```bash
docker compose exec web python manage.py assistant_eval --user <student email>
docker compose exec web python manage.py assistant_eval --user <email> --category false_premise
docker compose exec web python manage.py assistant_eval --user <email> --langsmith
```

Run it after every prompt, guide or model change and compare the score. `--langsmith` uploads
the questions once as the dataset `qualt-assistant-evals` and records an experiment named after
the model, so runs can be compared side by side in LangSmith. After editing `questions.json`,
delete that dataset in LangSmith so it is uploaded again.

## Adding a tool

1. Write a small function inside `build_tools()` in `tools.py`. Its docstring is what the model reads.
2. Call an existing read-only endpoint with `call_api(user, "/api/...")` so permissions stay the same.
3. Add it to `functions` and add a test in `tests.py` for a role that may and a role that may not see it.
4. Add a question for it to `evals/questions.json`.
