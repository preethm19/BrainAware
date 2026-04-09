# pip install streamlit pyserial numpy scipy matplotlib

import streamlit as st
import serial
import numpy as np
from scipy.signal import butter, lfilter
import matplotlib.pyplot as plt
from collections import deque

# ===== CONFIG =====
PORT = 'COM18'   # change this
BAUD = 115200
fs = 250
window_size = 500

# ===== SERIAL =====
ser = serial.Serial(PORT, BAUD)

data = deque([0]*window_size, maxlen=window_size)

# ===== FILTERS =====
def bandpass(low, high, fs):
    nyq = 0.5 * fs
    b, a = butter(4, [low/nyq, high/nyq], btype='band')
    return b, a

def apply_filter(signal, low, high):
    b, a = bandpass(low, high, fs)
    return lfilter(b, a, signal)

bands = {
    "Delta": (0.5, 4),
    "Theta": (4, 8),
    "Alpha": (8, 13),
    "Beta": (13, 30),
    "Gamma": (30, 45)
}

# ===== STREAMLIT UI =====
st.set_page_config(layout="wide")
st.title("🧠 Real-Time EEG Dashboard")

tab1, tab2, tab3 = st.tabs(["Raw Waves", "Filtered", "Brain Waves"])

# ===== PLACEHOLDERS =====
raw_plot = tab1.empty()
filtered_plot = tab2.empty()
brain_plot = tab3.empty()

# ===== LOOP =====
while True:
    try:
        value = int(ser.readline().decode().strip())
        data.append(value)

        signal_array = np.array(data)

        # Filtered
        filtered = apply_filter(signal_array, 0.5, 40)

        # Brain bands
        band_signals = {}
        for band, (low, high) in bands.items():
            band_signals[band] = apply_filter(signal_array, low, high)

        # ===== RAW TAB =====
        fig1, ax1 = plt.subplots()
        ax1.plot(signal_array)
        ax1.set_title("Raw EEG Signal")
        raw_plot.pyplot(fig1)
        plt.close(fig1)

        # ===== FILTERED TAB =====
        fig2, ax2 = plt.subplots()
        ax2.plot(filtered)
        ax2.set_title("Filtered EEG (0.5–40 Hz)")
        filtered_plot.pyplot(fig2)
        plt.close(fig2)

        # ===== BRAIN WAVES TAB (STACKED) =====
        fig3, axs = plt.subplots(5, 1, figsize=(10, 8))

        for i, (band, signal_band) in enumerate(band_signals.items()):
            axs[i].plot(signal_band)
            axs[i].set_title(band)

        plt.tight_layout()
        brain_plot.pyplot(fig3)
        plt.close(fig3)

    except:
        continue