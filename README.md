# 🧠 BrainAware — AI Mental Health Companion

Real-time EEG mood monitoring paired with an empathetic AI chat companion.
Built with **PyTorch**, **LangGraph**, **Groq**, **FastAPI**, and a **React + Three.js** dashboard.

> **Disclaimer:** This project is for educational and research purposes only.
> It is **not** a substitute for professional mental-health care.

---

## Features

| Component | Stack |
|-----------|-------|
| EEG Classifier | 3-layer residual MLP (PyTorch) — 4-class mood detection |
| Real-time Stream | Background-thread simulator with exponential smoothing |
| Chat Agent | LangGraph + Groq (`llama-4-scout-17b`) with tool-calling |
| Backend API | FastAPI + Uvicorn — serves mood + chat over HTTP |
| Frontend UI | React 18 + Three.js — 3D holographic brain, live EEG waveforms |

**Agent tools:** `mood_analyzer` · `suggest_biofeedback` · `crisis_escalation`

---

## One-Click Setup

> All trained models and processed data are **already included** in the repo.
> No notebooks to run, no training required.

```bash
# 1. Clone
git clone https://github.com/youruser/BrainAware.git
cd BrainAware

# 2. Create & activate Python virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS / Linux

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Set your Groq API key
#    Create a .env file (or edit the existing one) and add:
#    GROQ_API_KEY=gsk_...
#    Get a free key at: https://console.groq.com

# 5. Start the backend
python scripts/run_app.py
```

The FastAPI server will start at **http://127.0.0.1:7860**.

---

## Running the React Frontend (Optional)

The React dashboard provides the full 3D holographic UI.

```bash
cd frontend
npm install           # first time only
npm run dev
```

Open **http://localhost:5173** in your browser.

> The frontend connects to the FastAPI backend for live mood and chat data.
> Make sure `python scripts/run_app.py` is running first.

---

## Project Structure

```
BrainAware/
├── .env                           # GROQ_API_KEY (create from .env.example)
├── .gitignore
├── requirements.txt
├── README.md
├── download_data.py               # Optional: re-download raw datasets
│
├── models/                        # Pre-trained artefacts — included in repo
│   ├── eeg_classifier.pth         # PyTorch MLP weights
│   ├── scaler.pkl                 # Feature scaler
│   ├── label_encoder.pkl          # Class label encoder
│   ├── class_names.pkl            # ['Anxious','Neutral','Relaxed','Stressed']
│   └── feature_names.pkl          # 50 EEG feature names
│
├── data/
│   ├── processed/                 # Included in repo
│   │   ├── unified_eeg_features.csv
│   │   └── unified_eeg_features.npz
│   └── raw/                       # Original EEG session CSVs
│
├── scripts/                       # All runnable Python code
│   ├── __init__.py
│   ├── eeg_classifier.py          # PyTorch model definition + inference
│   ├── simulated_stream.py        # Live EEG simulator (background thread)
│   ├── mental_health_agent.py     # LangGraph agent + Groq LLM tools
│   └── run_app.py                 # ← Main entry point
│
└── frontend/                      # React + Tailwind + Three.js dashboard
    ├── src/
    │   ├── components/            # UI components (BrainViewer, ChatPanel, ...)
    │   └── hooks/                 # useLiveData hook
    └── package.json
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | ✅ Yes | Free key from [console.groq.com](https://console.groq.com) |

---

## License

This project is released for educational purposes. Please use responsibly.
