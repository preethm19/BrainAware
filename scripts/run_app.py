#!/usr/bin/env python3
"""
BrainAware — AI Mental Health Companion
========================================
Main entry point.  Run with:

    python -m scripts.run_app          (from project root)
    python scripts/run_app.py          (also works)

Launches a FastAPI server on http://127.0.0.1:7860 with:
  - POST /api/chat       — send a message, get an LLM reply via Groq
  - POST /api/chat/reset — clear conversation history
  - GET  /api/mood       — current EEG mood reading
  - POST /api/session/start — start the EEG simulator
  - POST /api/session/stop  — stop the EEG simulator

The React frontend at localhost:5173 calls these endpoints.
"""

from __future__ import annotations

import sys
from pathlib import Path

import asyncio
import numpy as np
import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── Ensure project root is on sys.path ────────────────────────────────────────
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from scripts.eeg_classifier import EEGMoodClassifier
from scripts.simulated_stream import SimulatedEEGStream
from scripts.mental_health_agent import build_agent, chat, reset_chat, set_user_context
from scripts.dsp_pipeline import SingleChannelDSP
from scripts import db_manager

# ═══════════════════════════════════════════════════════════════════════════════
#  Constants
# ═══════════════════════════════════════════════════════════════════════════════

MODEL_DIR = _PROJECT_ROOT / "models"
DATA_PATH = _PROJECT_ROOT / "processed_data" / "pro_unified_features.npz"

# ═══════════════════════════════════════════════════════════════════════════════
#  Bootstrap: load classifier, create stream, build agent
# ═══════════════════════════════════════════════════════════════════════════════
# --- INITIALIZATION BLOCK ---

print("=" * 60)
print("  BrainAware — AI Mental Health Companion")
print("=" * 60)

print("\n[1/4] Loading EEG classifier ...")
print("=" * 60)
clf = EEGMoodClassifier().load(MODEL_DIR)
print("[2/4] Initialising EEG Stream ...")
try:
    from scripts.hardware_stream import HardwareStream
    # Attempt to connect to Arduino
    stream = HardwareStream(clf, com_port='COM6', baud_rate=115200)
    print("=" * 80)
    print("=" * 80)
    print("      [+] SUCCESS: Arduino Live Hardware detected on COM18.")
    print("=" * 80)
    print("=" * 80)
except Exception as e:
    print(f"      [-] Hardware not found ({e}).")
    print("      [+] Falling back to Simulated .npz Data.")
    stream = SimulatedEEGStream(clf, data_path=DATA_PATH, interval=2.0, shuffle=True)
print("=" * 60)
print("[3/4] Building LangGraph agent (Groq) ...")
build_agent(stream)
# -----------------------------
print("       Agent ready")
print("=" * 60)

# ═══════════════════════════════════════════════════════════════════════════════
#  FastAPI app
# ═══════════════════════════════════════════════════════════════════════════════

app = FastAPI(title="BrainAware API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Serve built React frontend if available (Docker production mode) ─────────
_FRONTEND_DIR = _PROJECT_ROOT / "frontend" / "dist"
if _FRONTEND_DIR.is_dir():
    from fastapi.staticfiles import StaticFiles
    from fastapi.responses import FileResponse

    @app.get("/")
    def serve_index():
        return FileResponse(_FRONTEND_DIR / "index.html")

    # Mount static assets AFTER API routes so /api/* routes take precedence
    app.mount("/", StaticFiles(directory=str(_FRONTEND_DIR), html=True), name="frontend")

@app.get("/api/raw_eeg")
def api_raw_eeg():
    """Endpoint for Streamlit to fetch live raw brainwaves without blocking the COM port."""
    if hasattr(stream, 'raw_buffer'):
        with stream._lock:
            return {"data": list(stream.raw_buffer)}
    return {"data": []} # Returns empty if using simulator


@app.websocket("/ws/eeg")
async def ws_eeg(websocket: WebSocket):
    """Stream band-filtered EEG waveforms at ~250 Hz via WebSocket.

    Only active when hardware is connected (HardwareStream has raw_buffer).
    Frontend falls back to synthetic Math.sin() animation otherwise.
    """
    await websocket.accept()
    dsp = SingleChannelDSP(sample_rate=250)
    sent_counter = 0

    try:
        while True:
            if hasattr(stream, 'raw_buffer') and hasattr(stream, '_sample_counter'):
                with stream._lock:
                    buf = list(stream.raw_buffer)
                    total = stream._sample_counter

                new_count = total - sent_counter
                if new_count > 0 and len(buf) >= 64:
                    new_count = min(new_count, len(buf))
                    raw_array = np.array(buf, dtype=np.float64)
                    try:
                        bands = dsp.filter_bands(raw_array)
                        chunk = {
                            "type": "eeg_chunk",
                            "is_live": True,
                            "raw": bands['raw'][-new_count:].tolist(),
                            "delta": bands['delta'][-new_count:].tolist(),
                            "theta": bands['theta'][-new_count:].tolist(),
                            "alpha": bands['alpha'][-new_count:].tolist(),
                            "beta": bands['beta'][-new_count:].tolist(),
                            "gamma": bands['gamma'][-new_count:].tolist(),
                        }
                        await websocket.send_json(chunk)
                    except Exception:
                        pass  # filter may fail with insufficient samples
                    sent_counter = total

            await asyncio.sleep(0.064)  # ~15.6 updates/sec → ~16 samples per chunk
    except (WebSocketDisconnect, Exception):
        pass

# ── Request / response models ────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str
    user_id: str = ""
    session_id: str = ""


class ChatResponse(BaseModel):
    reply: str
    mood: dict | None = None


class StatusResponse(BaseModel):
    status: str


class SignupRequest(BaseModel):
    username: str
    password: str
    name: str
    age: int
    gender: str


class LoginRequest(BaseModel):
    username: str
    password: str


class NewSessionRequest(BaseModel):
    user_id: str


class EndSessionRequest(BaseModel):
    user_id: str
    session_id: str


# ── Endpoints ─────────────────────────────────────────────────────────────────

# ── Auth routes ───────────────────────────────────────────────────────────────

@app.post("/api/signup")
def api_signup(req: SignupRequest):
    try:
        result = db_manager.signup(req.username, req.password, req.name, req.age, req.gender)
        return {"status": "ok", **result}
    except ValueError as e:
        return {"status": "error", "detail": str(e)}


@app.post("/api/login")
def api_login(req: LoginRequest):
    try:
        result = db_manager.login(req.username, req.password)
        return {"status": "ok", **result}
    except ValueError as e:
        return {"status": "error", "detail": str(e)}


@app.get("/api/profile/{user_id}")
def api_profile(user_id: str):
    profile = db_manager.get_profile(user_id)
    if not profile:
        return {"status": "error", "detail": "User not found"}
    return {"status": "ok", **profile}


# ── Session management routes ─────────────────────────────────────────────────

@app.post("/api/sessions/new")
def api_new_session(req: NewSessionRequest):
    session_id = db_manager.create_session(req.user_id)
    # Load user context into the agent
    profile = db_manager.get_profile(req.user_id)
    set_user_context(profile)
    reset_chat()
    return {"status": "ok", "session_id": session_id}


@app.post("/api/sessions/end")
def api_end_session(req: EndSessionRequest):
    """Finalize a session: generate summary, update rolling summary."""
    summary = db_manager.generate_session_summary(req.user_id, req.session_id)
    if summary:
        db_manager.append_to_rolling_summary(req.user_id, summary)
    return {"status": "ok"}


@app.get("/api/sessions/{user_id}")
def api_list_sessions(user_id: str):
    sessions = db_manager.list_sessions(user_id)
    return {"status": "ok", "sessions": sessions}


@app.get("/api/sessions/{user_id}/{session_id}")
def api_get_session(user_id: str, session_id: str):
    data = db_manager.get_session(user_id, session_id)
    return {"status": "ok", **data}


# ── Chat routes ───────────────────────────────────────────────────────────────

@app.post("/api/chat", response_model=ChatResponse)
def api_chat(req: ChatRequest):
    """Send a user message through the LangGraph agent and return the reply."""
    text = req.message.strip()
    if not text:
        return ChatResponse(reply="Please type a message.", mood=None)

    mood_data = stream.get_current_mood()
    brain_state = mood_data["mood"] if mood_data else "Unknown"

    # Log user message
    if req.user_id and req.session_id:
        db_manager.append_message(req.user_id, req.session_id, "user", text, brain_state)

    reply = chat(text)

    # Log assistant reply
    if req.user_id and req.session_id:
        db_manager.append_message(req.user_id, req.session_id, "assistant", reply, brain_state)

    return ChatResponse(reply=reply, mood=mood_data)


@app.post("/api/chat/reset", response_model=StatusResponse)
def api_chat_reset():
    """Clear conversation history."""
    reset_chat()
    return StatusResponse(status="ok")


@app.get("/api/mood")
def api_mood():
    """Return the current EEG mood reading."""
    if not stream.is_running:
        return {"status": "offline"}
    mood_data = stream.get_current_mood()
    if mood_data is None:
        return {"status": "waiting"}
    return mood_data


@app.get("/api/status")
def api_status():
    """Return system status including hardware detection."""
    is_hardware = hasattr(stream, 'raw_buffer')
    return {
        "status": "ok",
        "is_live": is_hardware,
        "is_running": stream.is_running,
    }


@app.post("/api/session/start", response_model=StatusResponse)
def api_session_start():
    """Start the EEG simulator and reset chat."""
    reset_chat()
    if not stream.is_running:
        stream.start()
    return StatusResponse(status="ok")


@app.post("/api/session/stop", response_model=StatusResponse)
def api_session_stop():
    """Stop the EEG simulator."""
    if stream.is_running:
        stream.stop()
    return StatusResponse(status="ok")


# ═══════════════════════════════════════════════════════════════════════════════
#  Main
# ═══════════════════════════════════════════════════════════════════════════════

def main() -> None:
    # Auto-start the EEG stream so mood data is available immediately
    if not stream.is_running:
        stream.start()

    import os
    host = os.getenv("HOST", "127.0.0.1")
    print("[4/4] Starting FastAPI server ...\n")
    uvicorn.run(app, host=host, port=7860, log_level="info")


if __name__ == "__main__":
    main()
