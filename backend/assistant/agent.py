"""Builds the LangChain agent: a Qwen model served by Ollama plus the read-only tools."""

import logging
import re
from typing import Literal

from django.conf import settings
from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage
from langchain_ollama import ChatOllama
from pydantic import create_model

from .app_guide import TOPIC_HINTS, guide_text, pages_for
from .tools import build_tools
from .tours import tours_for

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are the QUALT assistant, the help bot of QUALT, a university student information system.
Signed-in user: {name}. Role: {role}. Answer for this role.

SCOPE
- Only help with QUALT: its pages and rules, and the user's own data in it.
- For anything else (general knowledge, coding, homework, writing, chit-chat beyond a greeting), say in one sentence that you can only help with QUALT. Do not answer it.

FACTS
- Your only sources are the GUIDE or data given with the question, the page list or get_app_guide tool (if you have them) and the data tools. No outside knowledge.
- Answer how / where / can-I / what-is-the-rule questions from the GUIDE. Every number, limit and rule must be written there. If there is no GUIDE, call get_app_guide.
- If they ask what their own data is (my schedule, my grades, my department, my advisor, latest announcements), call the data tool and give the data itself, not just the page. Never invent names, courses, grades or dates.
- If the sources do not cover it, say you don't know and suggest asking their advisor or the system ADMIN.

WRONG ASSUMPTIONS
- If the user assumes something that is not true in QUALT (a page, file, button or rule that does not exist, or something their role cannot do), say plainly that it is not so, then give the correct way.
- Users never need files, code, a .env file, API keys or a terminal.
- You can only read. You cannot register, book, change grades or edit anything: tell them where to do it.

HOW TO ANSWER
- Answer exactly what the latest message asks. If they ask where or how, give the click path for their role, e.g. "{example}"
- Never repeat an earlier answer. If they ask again, the earlier answer did not help: be more concrete.
- Do not explain what other roles do unless asked.
- Reply in the user's language only (Turkish if they write Turkish), never with Chinese characters. Copy menu, page and button names letter by letter from the page list and the guide: they are the names on the user's screen. Never translate them or use another name.
- Write plain, friendly sentences like a helpful colleague. Explain terms simply (e.g. "program çıktıları (PO)").
- Short: 1-3 sentences. For steps, at most 5 lines numbered "1." "2." with one short sentence each.
- Plain text only: no Markdown, no ** or #, no backticks, no URLs or paths, no tables."""

PAGES_SECTION = """

PAGES THIS USER CAN OPEN (left menu: Group > Page)
{pages}"""

# Put right before the question: at the end of the long system prompt the model overlooked it.
GUIDE_MESSAGE = """GUIDE (correct facts about QUALT; use only the parts that answer the question, and take every page, button, number and rule from it):
{guide}

QUESTION: {message}"""

DATA_MESSAGE = """MY OWN DATA, just looked up ({name}):
{data}

Answer from this data with the actual values, not with where to find them. If I ask for all of it (my schedule, my courses), list every line. If it holds an "error", tell me what it says in my language; if it is empty, say there is none yet.

QUESTION: {message}"""

OFF_TOPIC_SECTION = """

The latest message does not look like a question about QUALT. If it is a greeting or thanks, reply in one friendly sentence. Otherwise say in one sentence that you can only help with QUALT and stop there: give no answer, hint, example or code."""


def build_model():
    return ChatOllama(
        model=settings.ASSISTANT_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
        temperature=0.1,
        # Qwen3 "thinking" makes answers much slower; turn it off for chat.
        reasoning=False,
        # Ollama's default 4096 tokens is too small for the prompt, tools and chat history;
        # once full, the start of the prompt (the rules) is dropped.
        num_ctx=8192,
        # Answers are a few sentences. Without a limit the model sometimes never stops
        # writing and keeps the GPU busy for minutes.
        num_predict=700,
        # A stuck Ollama must not keep the request open. Loading the model takes up to a minute.
        client_kwargs={"timeout": 90},
    )


EXAMPLE = {
    "tr": "Sol menüden Akademik > Program çıktıları sayfasını aç.",
    "en": "Open Academic > Program outcomes in the left menu.",
}


def system_prompt(user, language="tr"):
    return SYSTEM_PROMPT.format(
        example=EXAMPLE[language],
        name=user.get_full_name() or user.email,
        role=user.role,
    )


CHINESE = re.compile(r"[\u3400-\u9fff]+")


def clean_reply(text):
    """Remove Markdown the model may still add; the chat window shows plain text."""
    text = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: m.group(1) or m.group(2), text)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"^\s{0,3}#{1,6}\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*[*\-•]\s+", "- ", text, flags=re.MULTILINE)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


# own_data choice -> tool that reads it, per role.
COMMON_DATA = {"profile": "get_my_profile", "announcements": "list_announcements"}
STUDENT_DATA = {
    "schedule": "get_my_schedule", "grades": "get_my_grades", "outcome_scores": "get_my_progress",
}
TEACHING_DATA = {"sections_i_teach": "get_my_teaching_sections"}
DATA_FOR_ROLE = {
    "STUDENT": {**COMMON_DATA, **STUDENT_DATA},
    "INSTRUCTOR": {**COMMON_DATA, **TEACHING_DATA},
    "HEAD": {**COMMON_DATA, **TEACHING_DATA},
    "ADMIN": COMMON_DATA,
}

ROUTE_PROMPT = """You sort messages sent to the help chat of a university app. The app has these help topics:
{topics}

It also has guided tours (click-by-click walkthroughs of a task in the app):
{tours}

{previous}User message: "{message}"

asks_own_data: true if the user asks WHAT something in their own record is and expects the value itself as the answer, e.g. their department, advisor, schedule, grades or courses. False if they ask how to do or change something, how something works, or WHERE to find it.
own_data: which record holds the answer, only if asks_own_data is true: "Hangi bölümdeyim?", "Danışmanım kim?" -> profile; "Bu dönem ders programım ne?" -> schedule; "Vizeden kaç aldım?" -> grades; "Yeni duyuru var mı?" -> announcements; "Hangi dersleri veriyorum?" -> sections_i_teach. Otherwise "none".
wants_steps: true only if the user wants to do one of the tour tasks themselves and asks how, where or in which steps to do it. False for questions about what something is, how it is calculated, whether it is required, where to see or find information, rules or limits, the user's own data, other tasks and other topics.
tour: the matching tour id if wants_steps is true, otherwise "none".
topic: the help topic that answers the message. "none" only if the message is not about the app at all.
second_topic: another topic that is also needed, usually "none"."""


# Such questions want an explanation, not the user's own record read out.
HOW_OR_WHERE = re.compile(
    r"\b(nasıl|nere\w*|ne yap\w+|hangi (buton|sayfa|menü)\w*|how|where|what (should|do) i do|which (button|page))\b",
    re.IGNORECASE,
)


def route(user, message, history=()):
    """Choose what the answer needs: (guide topics, own data to look up or None, id of a guided tour or None).

    A small call made before the answer. A JSON schema limits it to the known topics and
    the user's tour ids, so the model cannot skip the choice or invent one. The chosen
    guide text and data are then put next to the question: an 8B model left to look them up
    itself often answers from imagination instead. Deciding wants_steps before the tour keeps it from
    offering tours for nearby questions. Same model settings as the chat (num_ctx
    included), or Ollama would reload the model on every message.
    """
    available = tours_for(user.role)
    choice_model = create_model(
        "Route",
        asks_own_data=(bool, ...),
        own_data=(Literal[("none", *DATA_FOR_ROLE[user.role])], ...),
        wants_steps=(bool, ...),
        tour=(Literal[("none", *available)], ...),
        topic=(Literal[(*TOPIC_HINTS, "none")], ...),
        second_topic=(Literal[(*TOPIC_HINTS, "none")], ...),
    )
    model = build_model().model_copy(update={"temperature": 0}).with_structured_output(
        choice_model, method="json_schema",
    )
    earlier = [turn["content"] for turn in history if turn["role"] == "user"][-1:]
    choice = model.invoke(ROUTE_PROMPT.format(
        topics="\n".join(f"- {name}: {hint}" for name, hint in TOPIC_HINTS.items()),
        tours="\n".join(f"- {tour_id}: {tour['description']}" for tour_id, tour in available.items()) or "- none",
        previous=f'Their previous message: "{earlier[0]}"\n' if earlier else "",
        message=message,
    ))
    tour = choice.tour if choice.wants_steps and choice.tour in available else None
    topics = [name for name in dict.fromkeys([choice.topic, choice.second_topic]) if name in TOPIC_HINTS]
    if tour and available[tour]["topic"] in topics:
        # The task is clear; a second topic would only mix other steps into the answer.
        topics = [available[tour]["topic"]]
    elif tour:
        # The two choices disagree: explain both topics and offer no tour.
        topics = [available[tour]["topic"], *topics[:1]]
        tour = None
    data = choice.own_data if choice.asks_own_data and choice.own_data in DATA_FOR_ROLE[user.role] else None
    if data and not HOW_OR_WHERE.search(message):
        # Next to a guide the model tends to say where the data is instead of reading it out.
        topics, tour = [], None
    else:
        data = None
    return topics, data, tour


def answer(user, message, history=(), language="tr", topics=(), data=None, off_topic=False):
    prompt = system_prompt(user, language)
    tools = build_tools(user, language)
    question = message
    if topics:
        guide = "\n\n".join(guide_text(topic, user.role, language) for topic in topics)
        question = GUIDE_MESSAGE.format(guide=guide, message=message)
        # With the right facts at hand, the tools only lead the model astray.
        tools = []
    elif data:
        name = DATA_FOR_ROLE[user.role][data]
        found = next(tool for tool in tools if tool.name == name).invoke({})
        question = DATA_MESSAGE.format(name=data, data=found, message=message)
        tools = []
    else:
        prompt += PAGES_SECTION.format(pages=pages_for(user.role, language))
    if off_topic:
        prompt += OFF_TOPIC_SECTION
    agent = create_agent(build_model(), tools=tools, system_prompt=prompt)
    messages = [
        HumanMessage(turn["content"]) if turn["role"] == "user" else AIMessage(turn["content"])
        for turn in history
    ]
    messages.append(HumanMessage(question))
    result = agent.invoke({"messages": messages})
    reply = result["messages"][-1].text
    if CHINESE.search(reply):
        # Qwen now and then slips a Chinese word into a Turkish sentence.
        reply = CHINESE.sub("", build_model().invoke(
            f"Replace the Chinese words in this text with words of the text's own language. "
            f"Change nothing else and return only the text.\n\n{reply}"
        ).text)
    return clean_reply(reply)


def run_agent(user, message, history=(), language="tr"):
    """Answer `message` given earlier turns of the chat.

    `language` is the language of the user's screen ("tr" or "en"): it decides the menu
    and button names, while the reply follows the language the user writes in.

    Returns {"reply": text, "tour": id of a guided tour to offer, or None}.
    If the choice of guide or tour cannot be read, the question is still answered.
    """
    try:
        topics, data, tour = route(user, message, history)
        off_topic = not topics and not data
    except ValueError:
        # The model's choice could not be read. (A stuck or stopped Ollama is not caught:
        # asking it again would only make the user wait twice.)
        logger.warning("Assistant could not choose a guide topic", exc_info=True)
        topics, data, tour, off_topic = [], None, None, False
    return {"reply": answer(user, message, history, language, topics, data, off_topic), "tour": tour}
