#!/usr/bin/env python3
"""
BrainAware — AI Mental Health Companion
========================================
Main entry point.  Run with:

    python -m scripts.run_app          (from project root)
    python scripts/run_app.py          (also works)

Launches a Gradio UI with:
  - LLM-powered empathetic chat  (Groq / llama-3.1-8b-instant)
  - Live EEG mood indicator      (confidence bar + probability breakdown)
  - 5-band real-time EEG waveform (Gamma / Beta / Alpha / Theta / Delta)
"""

from __future__ import annotations

import io
import sys
import time
import base64
import json
from pathlib import Path

import numpy as np
import plotly.graph_objects as go
import gradio as gr

# ── Ensure project root is on sys.path ────────────────────────────────────────
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from scripts.eeg_classifier import EEGMoodClassifier
from scripts.simulated_stream import SimulatedEEGStream
from scripts.mental_health_agent import build_agent, chat, reset_chat


# ═══════════════════════════════════════════════════════════════════════════════
#  Constants & design tokens
# ═══════════════════════════════════════════════════════════════════════════════

MODEL_DIR = _PROJECT_ROOT / "models"
DATA_PATH = _PROJECT_ROOT / "data" / "processed" / "unified_eeg_features.npz"

MOOD_COLOR = {
    "Relaxed": "#00E5A0", "Neutral": "#64B5F6",
    "Stressed": "#FFA726", "Anxious": "#EF5350", "Unknown": "#78909C",
}

# ── EEG band definitions for the 5-channel waveform display ──────────────────

_BANDS = [
    {"name": "Gamma",  "label": "Awareness",   "freq": 35.0, "color": "#E040FB"},
    {"name": "Beta",   "label": "Alertness",   "freq": 20.0, "color": "#448AFF"},
    {"name": "Alpha",  "label": "Relaxed",     "freq": 10.0, "color": "#00E676"},
    {"name": "Theta",  "label": "Tired",       "freq": 5.5,  "color": "#FFAB40"},
    {"name": "Delta",  "label": "Deep Rest",   "freq": 2.0,  "color": "#FF5252"},
]

# Mood modulates the amplitude of each band (realistic-ish distribution)
_MOOD_BAND_AMP = {
    #                   Gamma  Beta   Alpha  Theta  Delta
    "Relaxed":  np.array([0.20, 0.25, 0.90, 0.35, 0.30]),
    "Neutral":  np.array([0.30, 0.45, 0.55, 0.30, 0.25]),
    "Stressed": np.array([0.50, 0.85, 0.30, 0.20, 0.15]),
    "Anxious":  np.array([0.65, 0.90, 0.20, 0.25, 0.20]),
    "Unknown":  np.array([0.30, 0.40, 0.40, 0.30, 0.30]),
}

_WAVE_SECONDS = 4.0
_WAVE_SR = 256
_WAVE_SAMPLES = int(_WAVE_SECONDS * _WAVE_SR)

# ── Phase accumulators (one per band) so waveforms scroll smoothly ────────────
_band_phases = np.zeros(len(_BANDS))


# ═══════════════════════════════════════════════════════════════════════════════
#  5-band EEG waveform — Plotly figure embedded as HTML
# ═══════════════════════════════════════════════════════════════════════════════

def _build_waveform_html(mood: str = "Unknown") -> str:
    """Generate a 5-row stacked EEG waveform as Plotly HTML."""
    global _band_phases

    amps = _MOOD_BAND_AMP.get(mood, _MOOD_BAND_AMP["Unknown"])
    t = np.linspace(0, _WAVE_SECONDS, _WAVE_SAMPLES)
    rng = np.random.default_rng()

    fig = go.Figure()

    for i, band in enumerate(_BANDS):
        a = amps[i]
        f = band["freq"]
        phase = _band_phases[i]

        # Compose wave: fundamental + harmonics + noise
        y = (
            a * np.sin(2 * np.pi * f * t + phase)
            + 0.25 * a * np.sin(2 * np.pi * f * 1.6 * t + phase * 1.3)
            + 0.15 * a * np.sin(2 * np.pi * f * 0.4 * t + phase * 0.8)
            + rng.normal(0, 0.06 * a, len(t))
        )

        # Offset each band vertically so they stack without overlap
        offset = (len(_BANDS) - 1 - i) * 2.8
        y_offset = y + offset

        fig.add_trace(go.Scatter(
            x=t, y=y_offset,
            mode="lines",
            line=dict(color=band["color"], width=1.2),
            fill="none",
            hoverinfo="skip",
            showlegend=False,
        ))

        # Band label annotation on the left
        fig.add_annotation(
            x=-0.02, y=offset,
            xref="paper", yref="y",
            text=f"<b>{band['name']}</b>  <span style='color:#667'>{band['label']}</span>",
            showarrow=False,
            font=dict(size=9, color=band["color"]),
            xanchor="right",
        )

        _band_phases[i] += 2 * np.pi * f * 0.25   # scroll forward

    fig.update_layout(
        height=310,
        margin=dict(l=90, r=8, t=8, b=8),
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        xaxis=dict(
            visible=False, range=[0, _WAVE_SECONDS],
            fixedrange=True,
        ),
        yaxis=dict(
            visible=False,
            range=[-1.5, (len(_BANDS) - 1) * 2.8 + 1.5],
            fixedrange=True,
        ),
        dragmode=False,
    )

    return fig.to_html(
        include_plotlyjs="cdn",
        full_html=False,
        config={"displayModeBar": False, "staticPlot": True},
    )


# ═══════════════════════════════════════════════════════════════════════════════
#  Right sidebar — mood status + waveform + probability bars
# ═══════════════════════════════════════════════════════════════════════════════

_GLASS = (
    "background:rgba(255,255,255,0.04);"
    "backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);"
    "border:1px solid rgba(255,255,255,0.08);"
    "border-radius:16px;"
)

_GLASS_INNER = (
    "background:rgba(255,255,255,0.03);"
    "border:1px solid rgba(255,255,255,0.06);"
    "border-radius:12px;padding:14px;"
)


def _sidebar_html(stream: SimulatedEEGStream) -> str:
    """Build the complete right-sidebar monitoring panel."""
    mood_data = stream.get_current_mood() if stream.is_running else None

    if mood_data is None:
        return f"""
        <div style="{_GLASS}padding:40px 20px;text-align:center;
                     font-family:'Inter',system-ui,sans-serif;">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none"
               stroke="#4a5568" stroke-width="1.5" style="opacity:.5;margin-bottom:12px;">
            <path d="M12 2a7 7 0 0 1 7 7c0 3.5-2 5.5-3 7-.6.9-1 1.7-1 3h-6c0-1.3-.4-2.1-1-3
                     -1-1.5-3-3.5-3-7a7 7 0 0 1 7-7z"/>
            <path d="M9 19h6"/><path d="M10 22h4"/>
          </svg>
          <p style="color:#8e99a4;font-weight:600;font-size:14px;margin:0 0 4px;">
            BCI Monitor Offline</p>
          <p style="color:#5a6270;font-size:12px;margin:0;">
            Start a session to begin<br/>real-time EEG monitoring.</p>
        </div>"""

    mood  = mood_data["mood"]
    conf  = mood_data["confidence"]
    color = MOOD_COLOR.get(mood, "#78909C")
    probs = mood_data["probabilities"]
    ts    = mood_data.get("timestamp", "")

    # ── Status indicator dot ──────────────────────────────────────────────────
    status_dot = (
        f'<span style="display:inline-block;width:7px;height:7px;border-radius:50%;'
        f'background:#00E676;box-shadow:0 0 6px #00E676;margin-right:6px;'
        f'vertical-align:middle;"></span>'
    )

    # ── Probability bars ──────────────────────────────────────────────────────
    bars = ""
    for cls in ["Relaxed", "Neutral", "Stressed", "Anxious"]:
        p = probs.get(cls, 0)
        c = MOOD_COLOR.get(cls, "#555")
        bars += f"""
        <div style="margin:6px 0;">
          <div style="display:flex;justify-content:space-between;font-size:11px;
                      color:#8899aa;margin-bottom:3px;">
            <span style="font-weight:500;">{cls}</span>
            <span style="font-variant-numeric:tabular-nums;">{p:.1%}</span>
          </div>
          <div style="background:rgba(255,255,255,0.06);border-radius:3px;
                      height:5px;overflow:hidden;">
            <div style="background:{c};width:{p*100:.1f}%;height:100%;border-radius:3px;
                        transition:width .9s cubic-bezier(.4,0,.2,1);"></div>
          </div>
        </div>"""

    # ── Waveform ──────────────────────────────────────────────────────────────
    waveform_html = _build_waveform_html(mood)

    return f"""
    <div style="{_GLASS}padding:20px;font-family:'Inter',system-ui,sans-serif;">

      <!-- Section title -->
      <div style="display:flex;align-items:center;margin-bottom:16px;">
        {status_dot}
        <span style="font-size:10px;font-weight:700;letter-spacing:1.5px;
                     text-transform:uppercase;color:#8899aa;">Live BCI Monitoring</span>
      </div>

      <!-- Current mood card -->
      <div style="{_GLASS_INNER}text-align:center;margin-bottom:14px;">
        <p style="font-size:10px;font-weight:600;letter-spacing:1px;
                  text-transform:uppercase;color:#667;margin:0 0 8px;">
          Detected State</p>
        <p style="font-size:28px;font-weight:800;color:{color};margin:0;
                  letter-spacing:0.5px;transition:color .6s ease;">{mood}</p>
        <p style="font-size:12px;color:#8899aa;margin:6px 0 10px;">
          Confidence <b style="color:{color};font-size:13px;">{conf:.0%}</b></p>
        <div style="background:rgba(255,255,255,0.06);border-radius:6px;
                    height:8px;overflow:hidden;margin:0 12px;">
          <div style="background:linear-gradient(90deg,{color}99,{color});
                      width:{conf*100:.0f}%;height:100%;border-radius:6px;
                      transition:width .9s cubic-bezier(.4,0,.2,1);"></div>
        </div>
      </div>

      <!-- EEG Waveform -->
      <div style="{_GLASS_INNER}margin-bottom:14px;padding:10px 8px 6px;">
        <p style="font-size:10px;font-weight:700;letter-spacing:1.2px;
                  text-transform:uppercase;color:#667;margin:0 0 4px 4px;">
          EEG Frequency Bands</p>
        {waveform_html}
      </div>

      <!-- Probability breakdown -->
      <div style="{_GLASS_INNER}">
        <p style="font-size:10px;font-weight:700;letter-spacing:1.2px;
                  text-transform:uppercase;color:#667;margin:0 0 8px;">
          Classification Probabilities</p>
        {bars}
      </div>

      <!-- Timestamp -->
      <p style="text-align:center;font-size:9px;color:#4a5568;margin:12px 0 0;
                font-variant-numeric:tabular-nums;">
        Last reading &middot; {ts}</p>
    </div>"""


# ═══════════════════════════════════════════════════════════════════════════════
#  Custom CSS — glassmorphic dark medical-tech theme
# ═══════════════════════════════════════════════════════════════════════════════

CUSTOM_CSS = r"""
/* ─────────────────── Global ─────────────────── */
*, *::before, *::after { box-sizing: border-box; }

.gradio-container {
    max-width: 1440px !important;
    font-family: 'Inter', 'SF Pro Display', 'Segoe UI', system-ui, sans-serif !important;
    background: linear-gradient(160deg, #070b14 0%, #0d1225 40%, #111827 100%) !important;
    min-height: 100vh;
}
.dark .gradio-container {
    background: linear-gradient(160deg, #070b14 0%, #0d1225 40%, #111827 100%) !important;
}

/* ─────────────────── Header  ─────────────────── */
#app-header {
    text-align: center;
    padding: 20px 0 10px;
    position: relative;
}
#app-header::after {
    content: '';
    position: absolute;
    bottom: 0; left: 10%; right: 10%;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(100,181,246,.18), transparent);
}
#hdr-title {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: .4px;
    background: linear-gradient(135deg, #64B5F6, #A78BFA, #64B5F6);
    background-size: 200% auto;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    margin: 0;
}
#hdr-sub {
    color: #5a6a7e;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: .6px;
    margin: 4px 0 0;
}

/* ─────────────────── Chat panel ─────────────────── */
#chat-window {
    border-radius: 16px !important;
    border: 1px solid rgba(255,255,255,0.06) !important;
    background: rgba(255,255,255,0.025) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
}
#chat-window .message-wrap {
    padding: 12px 16px !important;
}
#chat-window .bot, #chat-window .message.bot {
    background: rgba(100,181,246,0.06) !important;
    border: 1px solid rgba(100,181,246,0.1) !important;
    border-radius: 14px 14px 14px 4px !important;
}
#chat-window .user, #chat-window .message.user {
    background: rgba(167,139,250,0.10) !important;
    border: 1px solid rgba(167,139,250,0.12) !important;
    border-radius: 14px 14px 4px 14px !important;
}
#chat-window .message {
    font-size: 14px !important;
    line-height: 1.6 !important;
    color: #d0d8e4 !important;
}

/* ─────────────────── Input bar ─────────────────── */
#msg-input textarea {
    background: rgba(255,255,255,0.04) !important;
    backdrop-filter: blur(12px) !important;
    border: 1px solid rgba(255,255,255,0.08) !important;
    color: #d5dde8 !important;
    border-radius: 14px !important;
    font-size: 14px !important;
    padding: 12px 16px !important;
    transition: border-color .25s ease;
}
#msg-input textarea:focus {
    border-color: rgba(100,181,246,0.3) !important;
    box-shadow: 0 0 0 2px rgba(100,181,246,0.08) !important;
    outline: none !important;
}
#send-btn {
    border-radius: 14px !important;
    font-weight: 600 !important;
    font-size: 13px !important;
    background: linear-gradient(135deg, #5c6bc0, #7e57c2) !important;
    border: none !important;
    color: #fff !important;
    transition: filter .2s, transform .15s;
    letter-spacing: .3px;
}
#send-btn:hover  { filter: brightness(1.15); }
#send-btn:active { transform: scale(.97); }

/* ─────────────────── Sidebar ─────────────────── */
#mood-panel {
    min-height: 520px;
}
#mood-panel > div {
    /* plotly charts inside */
    overflow: visible !important;
}

/* ─────────────────── Buttons ─────────────────── */
.glass-btn {
    border-radius: 12px !important;
    font-weight: 600 !important;
    font-size: 12px !important;
    letter-spacing: .3px !important;
    backdrop-filter: blur(8px) !important;
    -webkit-backdrop-filter: blur(8px) !important;
    transition: filter .2s, transform .15s !important;
    padding: 8px 0 !important;
}
.glass-btn:hover  { filter: brightness(1.12) !important; }
.glass-btn:active { transform: scale(.97) !important; }

#start-btn {
    background: rgba(0,229,160,0.15) !important;
    border: 1px solid rgba(0,229,160,0.25) !important;
    color: #00E5A0 !important;
}
#stop-btn {
    background: rgba(239,83,80,0.15) !important;
    border: 1px solid rgba(239,83,80,0.25) !important;
    color: #EF5350 !important;
}
#clear-btn {
    background: rgba(255,255,255,0.04) !important;
    border: 1px solid rgba(255,255,255,0.08) !important;
    color: #667788 !important;
}

/* ─────────────────── Disclaimer ─────────────────── */
#disclaimer-bar {
    text-align: center;
    font-size: 10px;
    color: #3d4a5c;
    padding: 10px 0 4px;
    letter-spacing: .2px;
}

/* ─────────────────── Hide Gradio footer ─────────────────── */
footer { display: none !important; }
"""


# ═══════════════════════════════════════════════════════════════════════════════
#  Build the Gradio Blocks application
# ═══════════════════════════════════════════════════════════════════════════════

def build_app(stream: SimulatedEEGStream) -> gr.Blocks:
    """Construct and return the Gradio app (does not launch)."""

    with gr.Blocks(
        title="BrainAware — AI Mental Health Companion",
    ) as app:

        # ── Header ────────────────────────────────────────────────────────────
        gr.HTML(
            '<div id="app-header">'
            '  <p id="hdr-title">BrainAware</p>'
            '  <p id="hdr-sub">Real-time EEG Mental Health Companion</p>'
            "</div>"
        )

        with gr.Row():
            # ── LEFT: Chat ────────────────────────────────────────────────────
            with gr.Column(scale=7, min_width=480):
                chatbot = gr.Chatbot(
                    label="BrainAware",
                    height=560,
                    placeholder=(
                        "Start a session, then say hello.\n\n"
                        "I will read your brainwaves and we can talk."
                    ),
                    elem_id="chat-window",
                )
                with gr.Row():
                    msg_input = gr.Textbox(
                        placeholder="How are you feeling today?",
                        show_label=False,
                        scale=6,
                        container=False,
                        elem_id="msg-input",
                    )
                    send_btn = gr.Button(
                        "Send", variant="primary", scale=1,
                        elem_id="send-btn",
                    )

            # ── RIGHT: Monitoring sidebar ─────────────────────────────────────
            with gr.Column(scale=3, min_width=340):
                mood_display = gr.HTML(
                    value=_sidebar_html(stream), elem_id="mood-panel",
                )
                with gr.Row(equal_height=True):
                    start_btn = gr.Button(
                        "Start Session", elem_id="start-btn",
                        elem_classes=["glass-btn"],
                    )
                    stop_btn = gr.Button(
                        "Stop", elem_id="stop-btn",
                        elem_classes=["glass-btn"],
                    )
                clear_btn = gr.Button(
                    "Clear Chat", elem_id="clear-btn", size="sm",
                    elem_classes=["glass-btn"],
                )

        # ── Disclaimer ────────────────────────────────────────────────────────
        gr.HTML(
            '<p id="disclaimer-bar">'
            "BrainAware is an educational AI project &mdash; "
            "not a substitute for professional mental health care.</p>"
        )

        # ── Callbacks ─────────────────────────────────────────────────────────

        def on_start():
            reset_chat()
            if not stream.is_running:
                stream.start()
            time.sleep(0.6)
            return _sidebar_html(stream)

        def on_stop():
            if stream.is_running:
                stream.stop()
            return _sidebar_html(stream)

        def on_send(user_msg: str, history: list):
            if not user_msg.strip():
                return history, "", _sidebar_html(stream)
            history = history or []
            history.append({"role": "user", "content": user_msg})
            reply = chat(user_msg)
            history.append({"role": "assistant", "content": reply})
            return history, "", _sidebar_html(stream)

        def on_clear():
            reset_chat()
            return [], _sidebar_html(stream)

        def refresh_mood():
            return _sidebar_html(stream)

        # Wire events
        start_btn.click(on_start, outputs=[mood_display])
        stop_btn.click(on_stop, outputs=[mood_display])
        send_btn.click(
            on_send, inputs=[msg_input, chatbot],
            outputs=[chatbot, msg_input, mood_display],
        )
        msg_input.submit(
            on_send, inputs=[msg_input, chatbot],
            outputs=[chatbot, msg_input, mood_display],
        )
        clear_btn.click(on_clear, outputs=[chatbot, mood_display])

        # Auto-refresh sidebar every 2 s
        timer = gr.Timer(value=2)
        timer.tick(refresh_mood, outputs=[mood_display])

    return app


# ═══════════════════════════════════════════════════════════════════════════════
#  Main
# ═══════════════════════════════════════════════════════════════════════════════

def main() -> None:
    print("=" * 60)
    print("  BrainAware — AI Mental Health Companion")
    print("=" * 60)

    # 1. Load classifier
    print("\n[1/4] Loading EEG classifier ...")
    clf = EEGMoodClassifier().load(MODEL_DIR)
    print(f"       Classes : {clf.class_names}")

    # 2. Create simulator
    print("[2/4] Initialising EEG simulator ...")
    stream = SimulatedEEGStream(clf, data_path=DATA_PATH, interval=2.0, shuffle=True)
    print(f"       Samples : {len(stream._X):,}")

    # 3. Build agent
    print("[3/4] Building LangGraph agent (Groq) ...")
    build_agent(stream)
    print("       Agent ready")

    # 4. Launch UI
    print("[4/4] Starting Gradio UI ...\n")
    app = build_app(stream)
    app.launch(
        server_name="127.0.0.1",
        share=False,
        show_error=True,
        css=CUSTOM_CSS,
        theme=gr.themes.Base(
            primary_hue="indigo",
            secondary_hue="purple",
            neutral_hue="slate",
        ),
    )


if __name__ == "__main__":
    main()
