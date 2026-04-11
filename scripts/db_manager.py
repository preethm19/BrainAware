"""
db_manager.py — Local JSON database manager for BrainAware multi-user SaaS.

Directory layout:
    local_db/
        users.json                       ← {username: {password_hash, user_id}}
        data/{user_id}/
            profile.json                 ← {name, age, gender, rolling_llm_summary}
            sessions/{session_id}.json   ← [{role, text, dominant_brain_state, ts}]
"""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
DB_ROOT = _PROJECT_ROOT / "local_db"
USERS_FILE = DB_ROOT / "users.json"


# ═══════════════════════════════════════════════════════════════════════════════
#  Helpers
# ═══════════════════════════════════════════════════════════════════════════════

def _hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def _read_json(path: Path) -> Any:
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def _user_dir(user_id: str) -> Path:
    return DB_ROOT / "data" / user_id


def _sessions_dir(user_id: str) -> Path:
    return _user_dir(user_id) / "sessions"


def _profile_path(user_id: str) -> Path:
    return _user_dir(user_id) / "profile.json"


# ═══════════════════════════════════════════════════════════════════════════════
#  Auth
# ═══════════════════════════════════════════════════════════════════════════════

def signup(username: str, password: str, name: str, age: int, gender: str) -> dict:
    """Register a new user. Returns {user_id} or raises ValueError."""
    users = _read_json(USERS_FILE)
    if username in users:
        raise ValueError("Username already exists")

    user_id = uuid.uuid4().hex[:12]
    users[username] = {
        "password_hash": _hash_password(password),
        "user_id": user_id,
    }
    _write_json(USERS_FILE, users)

    # Create profile
    profile = {
        "name": name,
        "age": age,
        "gender": gender,
        "rolling_llm_summary": "",
    }
    _write_json(_profile_path(user_id), profile)
    _sessions_dir(user_id).mkdir(parents=True, exist_ok=True)

    return {"user_id": user_id}


def login(username: str, password: str) -> dict:
    """Authenticate a user. Returns {user_id, name} or raises ValueError."""
    users = _read_json(USERS_FILE)
    entry = users.get(username)
    if not entry or entry["password_hash"] != _hash_password(password):
        raise ValueError("Invalid username or password")

    user_id = entry["user_id"]
    profile = get_profile(user_id)
    return {"user_id": user_id, "name": profile.get("name", username)}


# ═══════════════════════════════════════════════════════════════════════════════
#  Profile
# ═══════════════════════════════════════════════════════════════════════════════

def get_profile(user_id: str) -> dict:
    return _read_json(_profile_path(user_id))


def update_rolling_summary(user_id: str, summary: str) -> None:
    profile = get_profile(user_id)
    profile["rolling_llm_summary"] = summary
    _write_json(_profile_path(user_id), profile)


# ═══════════════════════════════════════════════════════════════════════════════
#  Sessions
# ═══════════════════════════════════════════════════════════════════════════════

def create_session(user_id: str) -> str:
    """Create a new empty session file. Returns session_id."""
    session_id = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S") + "_" + uuid.uuid4().hex[:6]
    path = _sessions_dir(user_id) / f"{session_id}.json"
    _write_json(path, {"messages": [], "created": datetime.now(timezone.utc).isoformat()})
    return session_id


def append_message(user_id: str, session_id: str, role: str, text: str, brain_state: str) -> None:
    """Append a single message to a session log."""
    path = _sessions_dir(user_id) / f"{session_id}.json"
    data = _read_json(path)
    data.setdefault("messages", []).append({
        "role": role,
        "text": text,
        "dominant_brain_state": brain_state,
        "ts": datetime.now(timezone.utc).isoformat(),
    })
    _write_json(path, data)


def get_session(user_id: str, session_id: str) -> dict:
    path = _sessions_dir(user_id) / f"{session_id}.json"
    return _read_json(path)


def list_sessions(user_id: str) -> list[dict]:
    """Return a list of {session_id, created, dominant_state, message_count} sorted newest-first."""
    sdir = _sessions_dir(user_id)
    if not sdir.exists():
        return []

    sessions = []
    for f in sorted(sdir.glob("*.json"), reverse=True):
        data = _read_json(f)
        messages = data.get("messages", [])

        # Determine dominant brain state across the session
        states = [m.get("dominant_brain_state", "Neutral") for m in messages if m.get("dominant_brain_state")]
        dominant = max(set(states), key=states.count) if states else "Neutral"

        sessions.append({
            "session_id": f.stem,
            "created": data.get("created", ""),
            "dominant_state": dominant,
            "message_count": len(messages),
            "preview": messages[0]["text"][:60] if messages else "",
        })
    return sessions


# ═══════════════════════════════════════════════════════════════════════════════
#  Rolling summary generation
# ═══════════════════════════════════════════════════════════════════════════════

def generate_session_summary(user_id: str, session_id: str) -> str:
    """Build a concise summary string from a finished session.

    This is a deterministic extraction (no LLM call) that captures
    the key emotional states and topics discussed. The caller can
    optionally feed this through the LLM for refinement.
    """
    session = get_session(user_id, session_id)
    messages = session.get("messages", [])
    if not messages:
        return ""

    user_msgs = [m["text"] for m in messages if m["role"] == "user"]
    states = [m["dominant_brain_state"] for m in messages if m.get("dominant_brain_state")]
    dominant = max(set(states), key=states.count) if states else "Unknown"

    summary_parts = [
        f"Session {session_id} — dominant state: {dominant}.",
        f"User discussed: {'; '.join(user_msgs[:5])}",
    ]
    return " ".join(summary_parts)


def append_to_rolling_summary(user_id: str, new_session_summary: str) -> None:
    """Append session summary to rolling summary, keeping last ~1500 chars."""
    profile = get_profile(user_id)
    existing = profile.get("rolling_llm_summary", "")
    combined = (existing + "\n---\n" + new_session_summary).strip()
    # Keep the tail if it exceeds limit
    if len(combined) > 1500:
        combined = "..." + combined[-1500:]
    update_rolling_summary(user_id, combined)
