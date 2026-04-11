import serial
import numpy as np
from scipy.signal import butter, lfilter, iirnotch

# ---------------- SERIAL ----------------
ser = serial.Serial('COM6', 115200)

# ---------------- FILTERS ----------------
def bandpass(data, lowcut=1, highcut=40, fs=250):
    nyq = 0.5 * fs
    b, a = butter(4, [lowcut/nyq, highcut/nyq], btype='band')
    return lfilter(b, a, data)

def notch(data, fs=250):
    b, a = iirnotch(50, 30, fs)
    return lfilter(b, a, data)

# ---------------- FEATURE EXTRACTION ----------------
def extract_features(signal):
    return [
        np.mean(signal),
        np.std(signal),
        np.max(signal)
    ]

# ---------------- DUMMY MODEL ----------------
def model_predict(features):
    # replace with your ML model
    if features[1] > 20:
        return "HIGH ACTIVITY"
    else:
        return "LOW ACTIVITY"

# ---------------- MAIN LOOP ----------------
buffer = []

while True:
    line = ser.readline().decode().strip()

    if line.isdigit():
        buffer.append(int(line))

    if len(buffer) == 250:  # 1 second data
        signal = np.array(buffer)

        # ---- FILTERING ----
        signal = notch(signal)
        signal = bandpass(signal)

        # ---- FEATURES ----
        features = extract_features(signal)

        # ---- MODEL ----
        prediction = model_predict(features)

        print("Prediction:", prediction)

        buffer = []