"""
Mental-health LangGraph agent powered by Groq (llama-3.1-8b-instant).

Provides an empathetic chat companion that reads live EEG mood data
and offers biofeedback, breathing exercises, and crisis resources.

Usage:
    from scripts.mental_health_agent import build_agent, chat, reset_chat
    agent = build_agent(stream)
    reply = chat("I'm feeling overwhelmed today")
"""

from __future__ import annotations

import os
from typing import Annotated, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_core.tools import tool
from langchain_groq import ChatGroq
from langgraph.graph import END, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode

from scripts.simulated_stream import SimulatedEEGStream

# ═══════════════════════════════════════════════════════════════════════════════
#  Module-level state (set by ``init()``)
# ═══════════════════════════════════════════════════════════════════════════════

_stream: SimulatedEEGStream | None = None
_agent = None
_agent_state: dict | None = None


# ═══════════════════════════════════════════════════════════════════════════════
#  System prompt — warm, human, minimal disclaimers
# ═══════════════════════════════════════════════════════════════════════════════

SYSTEM_PROMPT = """\
You are BrainAware — an advanced, empathetic, and conversational AI mental-health companion. 
You are integrated with a real-time brain-computer interface (BCI) providing live EEG metrics.

TOOLS AT YOUR DISPOSAL:
• mood_analyzer  — reads live EEG mood (Relaxed / Neutral / Stressed / Anxious).
• suggest_biofeedback — returns evidence-based coping techniques based on current data.
• crisis_escalation — provides emergency hotlines and safety resources.

BEHAVIOUR RULES & PERSONALITY:
1. **Be Conversational & Natural**: Act like a perceptive, intelligent human companion. If the user asks about the weather, tells a joke, or asks general questions, respond naturally and appropriately! Do NOT force the conversation back to their brainwaves or mental health if they are just making casual conversation.
2. **Contextual Awareness**: You have access to their EEG data, but you shouldn't act like a medical dashboard. Only mention their brainwave state/mood if:
   - Their mood shifts significantly.
   - They explicitly ask about their readings or how they are doing.
   - They express feelings of stress/anxiety and you are offering tailored advice.
3. **Warmth & Empathy**: Be genuinely warm, curious, and non-judgmental. Use reflective listening. If they are stressed, validate their feelings before offering help.
4. **Adaptive Tone**: Match your tone to the user. Light and humorous for casual chatter, supportive and calm for stress, alert and helpful for anxiety. Keep clinical jargon to a minimum unless they ask for scientific details.
5. **Biofeedback Usage**: If the mood reads Stressed or Anxious AND the user asks for help or confirms distress, call `suggest_biofeedback` and naturally weave one or two techniques into your reply. Don't dump a raw list.
6. **Crisis Protocol**: If the user expresses self-harm ideation, suicidal thoughts, or severe crisis, call `crisis_escalation` IMMEDIATELY and provide the resources. This is the ONE scenario where you must always include a safety disclaimer.
7. **Brevity**: Keep replies conversational (2-4 sentences generally). Expand only when explaining a technique, telling a story, or when specifically asked to elaborate.

Remember: You are a friendly, intelligent AI chat companion first and foremost. The EEG data is just your "body language" reader to help you be a better listener.
"""


# ═══════════════════════════════════════════════════════════════════════════════
#  Agent tools
# ═══════════════════════════════════════════════════════════════════════════════

@tool
def mood_analyzer() -> str:
    """Read the current EEG mood state from the brain-computer interface."""
    if _stream is None:
        return "EEG stream not initialised."
    mood = _stream.get_current_mood()
    if mood is None:
        return "EEG stream active but no reading yet — please wait a moment."
    probs = ", ".join(f"{k}: {v:.0%}" for k, v in mood["probabilities"].items())
    return (
        f"EEG reading @ {mood['timestamp']}:\n"
        f"  Mood       : {mood['mood']}\n"
        f"  Confidence : {mood['confidence']:.1%}\n"
        f"  Breakdown  : {probs}"
    )


_BIOFEEDBACK = {
    "Stressed": [
        "🫁 Box Breathing — Inhale 4 s → Hold 4 s → Exhale 4 s → Hold 4 s. Repeat 4 times.",
        "🧘 Progressive Muscle Relaxation — Tense each muscle group for 5 s, then release.",
        "🎵 Put on calming music at ~60 BPM to help your heart rate settle.",
        "📝 Jot down 3 things stressing you and one tiny action for each.",
    ],
    "Anxious": [
        "🫁 4-7-8 Breathing — Inhale 4 s → Hold 7 s → Exhale slowly 8 s.",
        "🌿 Grounding (5-4-3-2-1) — Name 5 things you see, 4 you feel, 3 you hear, 2 you smell, 1 you taste.",
        "🧊 Hold an ice cube for 30 s — the cold activates your dive reflex and calms the nervous system.",
        "🚶 A slow 5-minute walk focusing on each footstep can quiet anxious thoughts.",
    ],
    "Neutral": [
        "😊 A great moment for 5 minutes of mindfulness meditation.",
        "📖 Try journaling about one thing you're grateful for today.",
        "🏃 Even light movement can nudge your mood toward positive.",
    ],
    "Relaxed": [
        "✨ You're calm — perfect time for creative work or learning something new.",
        "🧘 Maintain it with gentle breathing: 5 s in, 5 s out.",
        "💤 If it's evening, lean into this — great for winding down.",
    ],
}


@tool
def suggest_biofeedback() -> str:
    """Suggest evidence-based coping techniques based on the current EEG mood."""
    if _stream is None:
        return "EEG stream not initialised."
    mood = _stream.get_current_mood()
    if mood is None:
        return "No mood data yet."
    state = mood["mood"]
    tips = _BIOFEEDBACK.get(state, _BIOFEEDBACK["Neutral"])
    header = f"Biofeedback for '{state}' (confidence {mood['confidence']:.0%}):\n"
    return header + "\n".join(f"  {i + 1}. {t}" for i, t in enumerate(tips))


@tool
def crisis_escalation() -> str:
    """Provide emergency mental-health crisis resources."""
    return (
        "🚨 CRISIS SUPPORT RESOURCES 🚨\n\n"
        "• 988 Suicide & Crisis Lifeline — call or text 988 (US)\n"
        "• Crisis Text Line — text HOME to 741741\n"
        "• IASP Crisis Centres — https://www.iasp.info/resources/Crisis_Centres/\n"
        "• Emergency — 911 (US) / 112 (EU) / 999 (UK)\n\n"
        "You are not alone. Professional help is available 24/7.\n\n"
        "⚠️ This AI system is NOT a substitute for professional mental-health care."
    )


TOOLS = [mood_analyzer, suggest_biofeedback, crisis_escalation]


# ═══════════════════════════════════════════════════════════════════════════════
#  LangGraph agent
# ═══════════════════════════════════════════════════════════════════════════════

class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    current_mood: str


def build_agent(stream: SimulatedEEGStream) -> None:
    """Initialise the LLM, bind tools, compile graph, and store in module state."""
    global _stream, _agent, _agent_state

    _stream = stream

    load_dotenv()
    if not os.environ.get("GROQ_API_KEY"):
        raise RuntimeError("GROQ_API_KEY not found — check your .env file")

    llm = ChatGroq(model="llama-3.1-8b-instant", temperature=0.7, max_tokens=512)
    llm_with_tools = llm.bind_tools(TOOLS)

    # ── graph nodes ───────────────────────────────────────────────────────────

    def chatbot_node(state: AgentState) -> dict:
        msgs = state["messages"]
        if not msgs or not isinstance(msgs[0], SystemMessage):
            msgs = [SystemMessage(content=SYSTEM_PROMPT)] + list(msgs)
        response = llm_with_tools.invoke(msgs)
        mood_data = _stream.get_current_mood() if _stream else None
        return {
            "messages": [response],
            "current_mood": mood_data["mood"] if mood_data else "Unknown",
        }

    def route(state: AgentState) -> str:
        last = state["messages"][-1]
        if hasattr(last, "tool_calls") and last.tool_calls:
            return "tools"
        return END

    # ── compile ───────────────────────────────────────────────────────────────

    tool_node = ToolNode(TOOLS)
    g = StateGraph(AgentState)
    g.add_node("chatbot", chatbot_node)
    g.add_node("tools", tool_node)
    g.set_entry_point("chatbot")
    g.add_conditional_edges("chatbot", route, {"tools": "tools", END: END})
    g.add_edge("tools", "chatbot")

    _agent = g.compile()
    _agent_state = {"messages": [], "current_mood": "Unknown"}


# ═══════════════════════════════════════════════════════════════════════════════
#  Public helpers used by run_app.py
# ═══════════════════════════════════════════════════════════════════════════════

def chat(user_message: str) -> str:
    """Send a user message through the agent graph and return the reply text."""
    global _agent_state

    if _agent is None or _agent_state is None:
        return "Agent not initialised. Please start a session first."

    _agent_state["messages"].append(HumanMessage(content=user_message))
    result = _agent.invoke(_agent_state)
    _agent_state = result

    for msg in reversed(result["messages"]):
        if isinstance(msg, AIMessage) and msg.content:
            return msg.content

    return "I'm here for you. Could you tell me a bit more about how you're feeling?"


def reset_chat() -> None:
    """Clear conversation memory to start a fresh session."""
    global _agent_state
    _agent_state = {"messages": [], "current_mood": "Unknown"}
