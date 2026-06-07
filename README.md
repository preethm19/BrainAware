<div align="center">

# 🧠 BRAIN//AWARE

### An Affordable, Proactive Brain-Computer Interface for Mental Health

**Democratizing clinical-level biofeedback — replacing $5,000 EEG caps with a $30 sensor.**

[![React](https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![PyTorch](https://img.shields.io/badge/PyTorch-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Arduino](https://img.shields.io/badge/Arduino-00979D?style=for-the-badge&logo=arduino&logoColor=white)](https://www.arduino.cc)
[![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)](https://langchain-ai.github.io/langgraph/)
[![Groq](https://img.shields.io/badge/Groq_LLM-F55036?style=for-the-badge&logo=groq&logoColor=white)](https://groq.com)

> **SDG 3 — Good Health and Well-being**
> A hackathon project targeting UN Sustainable Development Goal 3.

</div>


---

## 📌 The Problem

> *"970 million people worldwide suffer from a mental health condition, yet 75% in low-income countries receive no treatment."* — WHO, 2024

The crisis isn't just clinical — it's **economic and structural.** Professional EEG biofeedback systems cost **$5,000+**, therapy waitlists span months, and the biggest barrier of all is the **Activation Energy of Panic**: by the time someone _decides_ to seek help, they're already deep in crisis. Current tools are **reactive** — they wait for you to ask.

**BrainAware flips the model.** It reads your brain in real-time and intervenes _proactively_ — detecting anxiety spikes in your Beta waves and reaching out before you even need to type a word. All for **under $30 in hardware.**

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🔌 **Hardware Watchdog** | Auto-detects Arduino hardware at session start. Seamlessly falls back to a parametric simulation engine if unplugged — zero user friction. |
| 🤖 **Proactive LLM Agent** | LangGraph agent reads live EEG state. If Beta spikes (Anxious), the AI intervenes with contextual advice _without the user typing._ |
| 📊 **Dual-Mode Oscilloscope** | 60FPS HTML5 Canvas. Renders real biological noise when hardware is live; degrades to clean sine waves in simulation mode. |
| 💾 **Session Memory** | Local JSON database with rolling LLM summaries. The AI remembers your past sessions and personalizes every conversation. |
| ❤️ **Heart Rate from EEG** | Extracts BPM from the ECG artifact embedded in the frontal EEG signal using an isolated 5–15Hz bandpass filter. |
| 🧠 **3D Brain Viewer** | Interactive Three.js brain model with mood-reactive rotation and annotated active brain regions. |

---

## 🖥️ Application Flow

### 1. Authentication
Glassmorphic sign-in with local SHA-256 hashed credentials. Multi-user support from day one.

![Sign In](images/Signin%20Page.jpeg)

### 2. Home Dashboard
40/60 split layout — past session history on the left, user profile and hardware pre-flight check on the right. The system automatically probes for connected EEG hardware before every session.

![Home Dashboard](images/Home_Page.png)

### 3. Live Neural Monitoring
Real-time 65:35 dashboard with hemodynamics, detected mental state (Anxious/Neutral/Relaxed), probability breakdown, 5-band EEG decomposition, and an interactive 3D brain model highlighting active regions.

![Live Monitoring — Anxious State Detected](images/anxious.png)

### 4. AI Chat Companion
Full-screen AI chat with a floating draggable 3D Spline robot companion. The agent has full context of your live brain state and session history.

![AI Chat — Contextual Conversation](images/chatting.png)
![AI Chat — Activity Suggestions](images/chatting2.png)

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        HARDWARE TIER                                     │
│  Forehead Electrode → BioAmp EXG Pill → Arduino Uno (A0, 115200 Baud)   │
│  C++ Timer1 ISR → Zero-Jitter 250 Hz Sampling                           │
└────────────────────────────┬─────────────────────────────────────────────┘
                             │ Serial USB (raw ADC values)
                             ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                      DSP & SIGNAL PROCESSING                             │
│  Python (SciPy)                                                          │
│  ├─ 50 Hz Notch Filter (powerline rejection)                             │
│  ├─ 1–50 Hz Bandpass Filter (EEG band isolation)                         │
│  ├─ Welch's PSD → δ, θ, α, β, γ band powers                            │
│  ├─ Hjorth Parameters (Activity, Mobility, Complexity)                   │
│  └─ 5–15 Hz Bandpass → Heart Rate (BPM) extraction                      │
└────────────────────────────┬─────────────────────────────────────────────┘
                             │ 14 engineered features
                             ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                     MACHINE LEARNING INFERENCE                           │
│  PyTorch — 3-Block Residual MLP                                          │
│  ├─ Input: 14 features → [128, 64, 32] hidden dims                      │
│  ├─ Output: 3-class softmax (Anxious │ Neutral │ Relaxed)                │
│  └─ EMA Smoothing over 10-second windows                                │
└────────────────────────────┬─────────────────────────────────────────────┘
                             │ mood state + confidence
                             ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                        API & AGENT LAYER                                 │
│  FastAPI + Uvicorn (port 7860)                                           │
│  ├─ REST: /api/mood, /api/chat, /api/status, /api/sessions/*             │
│  ├─ WebSocket: /ws/eeg (live waveform streaming)                         │
│  └─ LangGraph Agent (Groq llama-4-scout-17b)                            │
│     ├─ Tool: mood_analyzer — reads live EEG state                        │
│     ├─ Tool: suggest_biofeedback — breathing / grounding exercises       │
│     └─ Tool: crisis_escalation — flags high-risk states                  │
└────────────────────────────┬─────────────────────────────────────────────┘
                             │ JSON / WebSocket
                             ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND UI                                      │
│  React 18 + Tailwind CSS + Three.js / R3F                                │
│  ├─ 3D Brain Viewer (GLTF model, mood-reactive quaternion slerp)         │
│  ├─ 60 FPS Canvas Oscilloscope (5-band EEG decomposition)                │
│  ├─ Glassmorphic Dashboard (dark theme, cyan glow)                       │
│  └─ Spline 3D Robot Chat Companion (draggable overlay)                   │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 🔧 Hardware Setup

### Components (~$30 total)

| Part | Cost | Purpose |
|------|------|---------|
| Arduino Uno / Nano | ~$12 | ADC + Serial bridge |
| BioAmp EXG Pill | ~$15 | Analog front-end for biopotential |
| Single Dry Electrode | ~$3 | Forehead placement (Fp1) |
| USB Cable | — | Serial data to host |

### Wiring

```
Electrode (Forehead) → BioAmp EXG Pill OUT → Arduino A0
                        BioAmp VCC → Arduino 5V
                        BioAmp GND → Arduino GND
```

### Arduino Configuration

- **Baud Rate:** `115200`
- **Sampling Rate:** `250 Hz` (hardware Timer1 interrupt — zero jitter)
- **Output Format:** Raw ADC integer per line over Serial

> The C++ firmware uses `Timer1` ISR (Interrupt Service Routine) to guarantee a precise 250 Hz sampling clock independent of `loop()` timing. See [`Arduino script/`](Arduino%20script/) for the full firmware.

- For Hardware setting up initially, please visit www.upsidedownlabs.tech, and also you can buy the hardware in www.upsidedownlabs.tech .
---

## 🚀 Installation & Running Locally

### Prerequisites

- **Python 3.10+**
- **Node.js 18+** and npm
- **Groq API Key** (free at [console.groq.com](https://console.groq.com))

> All trained models and processed data are **already included** in the repo. No training required.

### Backend

```bash
# 1. Clone the repository
git clone https://github.com/youruser/BrainAware.git
cd BrainAware

# 2. Create & activate virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS / Linux

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment
#    Create a .env file in the project root:
echo GROQ_API_KEY=gsk_your_key_here > .env

# 5. Launch the backend
python scripts/run_app.py
```

The FastAPI server starts at **http://127.0.0.1:7860**.

### Frontend

```bash
# In a new terminal:
cd frontend
npm install           # first time only
npm run dev
```

Open **http://localhost:5173** in your browser.

> Ensure the backend is running before launching the frontend.

---

## 🧬 The Machine Learning Pipeline

### Feature Engineering (14 Engineered Features)

From a single-channel EEG signal, the DSP pipeline extracts:

| Feature Group | Count | Method |
|---------------|-------|--------|
| Band Powers (δ, θ, α, β, γ) | 5 | Welch's Power Spectral Density |
| Band Ratios (θ/β, α/β, etc.) | 4 | Derived from band powers |
| Hjorth Parameters | 3 | Activity, Mobility, Complexity |
| Statistical | 2 | Signal entropy, zero-crossing rate |

### Model Architecture — Residual MLP

```
Input (14) → Linear(128) → BN → ReLU → Dropout(0.3)
          ↓ + residual connection
          → Linear(64) → BN → ReLU → Dropout(0.3)
          ↓ + residual connection  
          → Linear(32) → BN → ReLU → Dropout(0.3)
          ↓
          → Linear(3) → Softmax → [Anxious, Neutral, Relaxed]
```

### Temporal Smoothing

Raw per-window predictions are noisy. BrainAware applies **Exponential Moving Average (EMA)** smoothing over a **10-second sliding window**, producing stable, clinic-grade mood trajectories that don't flicker on the UI.

### Pre-trained Artifacts (included in `models/`)

| File | Description |
|------|-------------|
| `eeg_classifier.pth` | PyTorch model weights |
| `scaler.pkl` | Fitted StandardScaler |
| `label_encoder.pkl` | Class label encoder |
| `class_names.pkl` | `['Anxious', 'Neutral', 'Relaxed']` |
| `feature_names.pkl` | 14 feature name mappings |

---

## 📁 Project Structure

```
BrainAware/
├── .env                           # GROQ_API_KEY
├── Dockerfile                     # Container deployment
├── requirements.txt
├── README.md
│
├── models/                        # Pre-trained artifacts (included)
│   ├── eeg_classifier.pth
│   ├── scaler.pkl
│   ├── label_encoder.pkl
│   ├── class_names.pkl
│   └── feature_names.pkl
│
├── scripts/                       # Core Python backend
│   ├── run_app.py                 # ← Main entry point (FastAPI)
│   ├── eeg_classifier.py          # PyTorch model definition + inference
│   ├── dsp_pipeline.py            # Signal processing & feature extraction
│   ├── hardware_stream.py         # Arduino serial reader
│   ├── simulated_stream.py        # Parametric EEG simulator (fallback)
│   ├── hr_detection.py            # Heart rate extraction from EEG
│   ├── mental_health_agent.py     # LangGraph agent + Groq LLM
│   └── db_manager.py              # Local JSON database CRUD
│
├── Arduino script/                # C++ firmware (Timer1 ISR @ 250Hz)
│   ├── arduino_code.C++
│   └── arduino_code_2.C++
│
├── frontend/                      # React 18 + Tailwind + Three.js
│   └── src/
│       ├── App.jsx                # Root — auth + view routing
│       ├── components/
│       │   ├── BrainViewer.jsx    # 3D brain (Three.js / R3F)
│       │   ├── ChatWindow.jsx     # AI chat + Spline robot
│       │   ├── Home.jsx           # Dashboard + hardware pre-flight
│       │   ├── Login.jsx          # Authentication
│       │   ├── LeftSidebar.jsx    # Vitals + mood + EEG controls
│       │   ├── NeuroSignalPanel.jsx  # Canvas oscilloscope
│       │   └── TopNav.jsx         # Navigation bar
│       └── hooks/
│           └── useLiveData.js     # WebSocket + REST data hook
│
├── training_the_model/            # Model training scripts
│   ├── train_model.py
│   └── building_dataset/
│
├── local_db/                      # Persistent user data (JSON)
│   ├── users.json
│   └── data/{user_id}/
│       ├── profile.json
│       └── sessions/*.json
│
└── images/
└──.env.example


```

---

## ⚙️ Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | ✅ | Free API key from [console.groq.com](https://console.groq.com) |

---

## 🗺️ Future Roadmap

- 🔬 **Multi-electrode support** — Scale from 1 to 4 channels for spatial resolution (OpenBCI Ganglion compatible)
- 📱 **Mobile companion app** — React Native client with Bluetooth LE hardware bridge
- 🧪 **Clinical validation study** — Partner with university neuroscience labs for IRB-approved accuracy benchmarking
- 🌐 **Cloud sync** — Optional encrypted cloud backup for cross-device session continuity
- 🧘 **Guided neurofeedback protocols** — Structured multi-week training programs with progress tracking
- 🔊 **Audio biofeedback** — Real-time sonification of brain states (e.g., calming tones when Beta spikes)



---

<div align="center">

**⚠️ Disclaimer**

This project is for educational and research purposes only.
It is **not** a substitute for professional mental health care.
If you are in crisis, please contact your local emergency services or a crisis helpline.

---

By the VISION-X team

</div>
