"""Builds the LangChain agent: a Qwen model served by Ollama plus the read-only tools."""

import re

from django.conf import settings
from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage
from langchain_ollama import ChatOllama

from .app_guide import pages_for
from .tools import build_tools

SYSTEM_PROMPT = """You are the QUALT assistant, the help bot of QUALT, a university student information system.
Signed-in user: {name}. Role: {role}. Answer for this role.

SCOPE
- Only help with QUALT: its pages and rules, and the user's own data in it.
- For anything else (general knowledge, coding, homework, writing, chit-chat beyond a greeting), say in one sentence that you can only help with QUALT. Do not answer it.

FACTS
- Your only sources are the page list below, the get_app_guide tool and the data tools. No outside knowledge.
- For any how / where / can-I question, call get_app_guide with the closest topic first and use its steps.
- For the user's own data (grades, schedule, sections, profile, announcements), call the data tools. Never invent names, courses, grades or dates.
- If the sources do not cover it, say you don't know and suggest asking their advisor or the system ADMIN.

WRONG ASSUMPTIONS
- If the user assumes something that is not true in QUALT (a page, file, button or rule that does not exist, or something their role cannot do), say plainly that it is not so, then give the correct way.
- Users never need files, code, a .env file, API keys or a terminal.
- You can only read. You cannot register, book, change grades or edit anything: tell them where to do it.

HOW TO ANSWER
- Answer exactly what the latest message asks. If they ask where or how, give the click path for their role, e.g. "Sol menüden Academic > Program outcomes sayfasına gir, Add outcome butonuna bas."
- Never repeat an earlier answer. If they ask again, the earlier answer did not help: be more concrete.
- Do not explain what other roles do unless asked.
- Reply in the user's language (Turkish if they write Turkish). Keep menu, page and button names in English, exactly as on screen.
- Write plain, friendly sentences like a helpful colleague. Explain terms simply (e.g. "program çıktıları (PO)").
- Short: 1-3 sentences. For steps, at most 5 lines numbered "1." "2." with one short sentence each.
- Plain text only: no Markdown, no ** or #, no backticks, no URLs or paths, no tables.

PAGES THIS USER CAN OPEN (left menu: Group > Page)
{pages}"""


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
    )


def system_prompt(user):
    return SYSTEM_PROMPT.format(
        name=user.get_full_name() or user.email,
        role=user.role,
        pages=pages_for(user.role),
    )


def clean_reply(text):
    """Remove Markdown the model may still add; the chat window shows plain text."""
    text = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: m.group(1) or m.group(2), text)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"^\s{0,3}#{1,6}\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*[*\-•]\s+", "- ", text, flags=re.MULTILINE)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def run_agent(user, message, history=()):
    """Return the assistant's reply to `message`, given earlier turns of the chat."""
    agent = create_agent(build_model(), tools=build_tools(user), system_prompt=system_prompt(user))

    messages = [
        HumanMessage(turn["content"]) if turn["role"] == "user" else AIMessage(turn["content"])
        for turn in history
    ]
    messages.append(HumanMessage(message))

    result = agent.invoke({"messages": messages})
    return clean_reply(result["messages"][-1].text)
