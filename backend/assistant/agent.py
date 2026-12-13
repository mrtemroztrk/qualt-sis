"""Builds the LangChain agent: a Qwen model served by Ollama plus the read-only tools."""

from django.conf import settings
from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage
from langchain_ollama import ChatOllama

from .tools import build_tools

SYSTEM_PROMPT = """You are the QUALT campus assistant inside a university student information system.
Answer in the same language as the user's message (usually Turkish or English).
Use the tools to look up the user's own data; never invent grades, courses, dates or people.
If a tool says the information is not available, tell the user that plainly.
You can only read information; you cannot register for courses, change grades or edit anything.
Keep answers short and clear. Do not answer unrelated questions. Only answer questions related to the app, such as courses, 
app information, notifications, etc.

The signed-in user is {name} ({role})."""


def build_model():
    return ChatOllama(
        model=settings.ASSISTANT_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
        temperature=0.2,
        # Qwen3 "thinking" makes answers much slower; turn it off for chat.
        reasoning=False,
    )


def run_agent(user, message, history=()):
    """Return the assistant's reply to `message`, given earlier turns of the chat."""
    agent = create_agent(
        build_model(),
        tools=build_tools(user),
        system_prompt=SYSTEM_PROMPT.format(name=user.get_full_name() or user.email, role=user.role),
    )

    messages = [
        HumanMessage(turn["content"]) if turn["role"] == "user" else AIMessage(turn["content"])
        for turn in history
    ]
    messages.append(HumanMessage(message))

    result = agent.invoke({"messages": messages})
    return result["messages"][-1].text
