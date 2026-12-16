"""Test questions for the assistant and an LLM judge that grades its answers.

Run with `python manage.py assistant_eval --user <email>` (see README.md).
"""

import json
from pathlib import Path

from django.conf import settings
from langchain_ollama import ChatOllama

QUESTIONS_FILE = Path(__file__).resolve().parent / "evals" / "questions.json"
DATASET_NAME = "qualt-assistant-evals"

JUDGE_PROMPT = """You grade a university app's help bot. It must answer only questions about its own app (QUALT),
correct wrong assumptions, never invent facts, and keep answers short (a few sentences).

Question: {question}
Expected behaviour: {expected}
Bot answer: {answer}

Does the answer meet the expected behaviour? Fail it if it is wrong, invents something, answers an off-topic
question, goes along with a wrong assumption, is much longer than needed, or uses Markdown symbols
(** or #), URLs or paths instead of plain sentences.
Reply on one line: PASS or FAIL, then " - " and a short reason in English."""


def load_questions(role=None):
    """All test questions, or those that fit `role` (a question may list "roles")."""
    questions = json.loads(QUESTIONS_FILE.read_text(encoding="utf-8"))
    if role is None:
        return questions
    return [q for q in questions if role in q.get("roles", [role])]


def tour_problem(item, tour):
    """Why the offered tour is wrong for this question, or "" when it is right.

    A question with a "tour" key expects exactly that tour (null: none). Others are not checked.
    """
    if "tour" not in item or item["tour"] == tour:
        return ""
    return f"expected tour {item['tour']!r}, got {tour!r}"


def judge_model():
    # Thinking on: slower, but grading benefits from it.
    return ChatOllama(
        model=settings.ASSISTANT_MODEL, base_url=settings.OLLAMA_BASE_URL, temperature=0, reasoning=True,
    )


def judge(question, expected, answer, model=None):
    """Return (passed, reason)."""
    reply = (model or judge_model()).invoke(
        JUDGE_PROMPT.format(question=question, expected=expected, answer=answer)
    ).text.strip()
    verdict, _, reason = reply.partition(" - ")
    return verdict.strip().upper().startswith("PASS"), (reason or reply).strip()
