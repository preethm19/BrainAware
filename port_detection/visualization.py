import streamlit as st
import numpy as np
import requests
import time
from scipy.signal import butter, lfilter
import matplotlib.pyplot as plt

# ===== CONFIG =====
FASTAPI_URL = "http://127.0.0.1:7860/api/raw_eeg"
fs = 250

# ===== FILTERS =====
def bandpass(low, high, fs):
    nyq = 0.5 * fs
    b, a = butter(4, [low/nyq, high/nyq], btype='band')
    return b, a

def apply_filter(signal, low, high):
    if len(signal) == 0: return signal
    b, a = bandpass(low, high, fs)
    return lfilter(b, a, signal)

bands = {
    "Delta": (1.0, 4.0),
    "Theta": (4.0, 8.0),
    "Alpha": (8.0, 12.0),
    "Beta": (12.0, 30.0),
    "Gamma": (30.0, 45.0)
}

# ===== STREAMLIT UI =====
st.set_page_config(layout="wide")
st.title("🧠 Live Brainwave Monitor")
st.caption("Listening to FastAPI Backend...")

tab1, tab2, tab3 = st.tabs(["Raw Waves", "Filtered (1-50Hz)", "Brain Bands"])

raw_plot = tab1.empty()
filtered_plot = tab2.empty()
brain_plot = tab3.empty()

# ===== LOOP =====
while True:
    try:
        # Fetch raw data from the main ML application safely!
        response = requests.get(FASTAPI_URL)
        data = response.json().get("data", [])

        if len(data) > 100:
            signal_array = np.array(data)

            # ===== RAW TAB =====
            fig1, ax1 = plt.subplots(figsize=(10, 3))
            ax1.plot(signal_array, color='cyan')
            ax1.set_title("Raw EEG Signal (Microvolts)")
            ax1.set_facecolor("black")
            raw_plot.pyplot(fig1)
            plt.close(fig1)

            # ===== FILTERED TAB =====
            filtered = apply_filter(signal_array, 1.0, 50.0)
            fig2, ax2 = plt.subplots(figsize=(10, 3))
            ax2.plot(filtered, color='lime')
            ax2.set_title("Filtered EEG (1–50 Hz)")
            ax2.set_facecolor("black")
            filtered_plot.pyplot(fig2)
            plt.close(fig2)

            # ===== BANDS TAB =====
            fig3, axes = plt.subplots(5, 1, figsize=(10, 8), sharex=True)
            colors = ['purple', 'blue', 'green', 'orange', 'red']
            for ax, (band_name, (low, high)), color in zip(axes, bands.items(), colors):
                band_sig = apply_filter(signal_array, low, high)
                ax.plot(band_sig, color=color)
                ax.set_ylabel(band_name)
                ax.set_facecolor("black")
            fig3.tight_layout()
            brain_plot.pyplot(fig3)
            plt.close(fig3)

    except Exception as e:
        st.error(f"Waiting for Main App Server... Start run_app.py first.")
    
    time.sleep(0.5) # Refresh 2 times per second to prevent UI lag