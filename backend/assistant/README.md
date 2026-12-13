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
- `tools.py`: read-only tools. Each one calls an existing API view **as the signed-in user**, so the
  normal permission classes decide what the assistant may see. A student asking for another
  student's grades gets "not available for your role".

| Tool | API it calls | Who gets data |
| --- | --- | --- |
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

## Adding a tool

1. Write a small function inside `build_tools()` in `tools.py`. Its docstring is what the model reads.
2. Call an existing read-only endpoint with `call_api(user, "/api/...")` so permissions stay the same.
3. Add it to `functions` and add a test in `tests.py` for a role that may and a role that may not see it.
