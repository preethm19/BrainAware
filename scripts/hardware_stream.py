import serial
import threading
import time
from datetime import datetime
import numpy as np
from scripts.dsp_pipeline import SingleChannelDSP
from scripts.eeg_classifier import EEGMoodClassifier
from scripts.hr_detection import HeartRateExtractor

class HardwareStream:
    _ALPHA = 0.15 # Exponential Moving Average (EMA) smoothing factor

    def __init__(self, classifier: EEGMoodClassifier, com_port='COM3', baud_rate=115200):
        self.classifier = classifier
        self.dsp = SingleChannelDSP(sample_rate=250)
        self.hr_extractor = HeartRateExtractor(sample_rate=250) # Init HR Extractor
        
        self.com_port = com_port
        self.baud_rate = baud_rate
        
        self._running = False
        self._thread = None
        self._lock = threading.Lock()
        
        # 3 Classes: Anxious, Neutral, Relaxed 
        self._smoothed_probs = np.array([0.33, 0.33, 0.34]) 
        self._current_mood = None
        self._current_hr = 72 # Baseline HR
        
        # Buffer for Streamlit / Raw API (Holds last 500 raw samples)
        self.raw_buffer = [0] * 500
        self._sample_counter = 0  # monotonic counter for WebSocket sync

        # Immediate hardware test. Will throw exception if Arduino isn't plugged in.
        print(f"[*] Attempting to bind to {self.com_port}...")
        self.serial_conn = serial.Serial(self.com_port, self.baud_rate, timeout=1)

    def _stream_loop(self):
        local_buffer = []
        while self._running:
            try:
                # Read raw voltage from Arduino
                raw_line = self.serial_conn.readline().decode('utf-8', errors='ignore').strip()
                if raw_line:
                    val = float(raw_line)
                    local_buffer.append(val)
                    
                    with self._lock:
                        self.raw_buffer.append(val)
                        if len(self.raw_buffer) > 500:
                            self.raw_buffer.pop(0) # Keep buffer exactly at 500 items
                        self._sample_counter += 1

                # Process every 2 seconds (500 samples @ 250Hz)
                if len(local_buffer) >= 500:
                    raw_window = np.array(local_buffer[-500:])
                    local_buffer = local_buffer[-250:] # 50% overlap for fluid 2x/sec updates
                    
                    # 1. DSP Extraction (14 Features)
                    features = self.dsp.extract_14_features(raw_window)
                    
                    # 2. ML Prediction & Smoothing
                    raw_probs = self.classifier.predict_proba(features)
                    prob_array = np.array([raw_probs.get(c, 0) for c in self.classifier.class_names])
                    
                    self._smoothed_probs = (self._ALPHA * prob_array) + ((1 - self._ALPHA) * self._smoothed_probs)
                    self._smoothed_probs /= self._smoothed_probs.sum() # Normalize
                    
                    probs_dict = {c: float(p) for c, p in zip(self.classifier.class_names, self._smoothed_probs)}
                    mood = max(probs_dict, key=probs_dict.get)
                    
                    # 3. Heart Rate Extraction
                    self._current_hr = self.hr_extractor.get_bpm(raw_window)

                    # 4. Extract Wave Powers for React UI
                    # (Indices 0-4 correspond to Delta, Theta, Alpha, Beta, Gamma in DSP pipeline)
                    wave_data = {
                        "Delta": float(features[0]), 
                        "Theta": float(features[1]),
                        "Alpha": float(features[2]), 
                        "Beta": float(features[3]),
                        "Gamma": float(features[4])
                    }
                    
                    # 5. Update Thread-Safe State Dictionary
                    with self._lock:
                        self._current_mood = {
                            "mood": mood,
                            "confidence": probs_dict[mood],
                            "probabilities": probs_dict,
                            "waves": wave_data,
                            "heart_rate": self._current_hr,
                            "timestamp": datetime.now().isoformat(timespec="seconds"),
                            "is_live": True
                        }
            except Exception as e:
                # Catch malformed serial data gracefully without crashing the thread
                time.sleep(0.01)

    def start(self) -> None:
        if self._running: return
        self._running = True
        self._thread = threading.Thread(target=self._stream_loop, daemon=True)
        self._thread.start()

    def get_current_mood(self) -> dict | None:
        with self._lock:
            return self._current_mood.copy() if self._current_mood else None

    def stop(self) -> None:
        self._running = False
        if self._thread: self._thread.join(timeout=2)
        if self.serial_conn and self.serial_conn.is_open:
            self.serial_conn.close()

    @property
    def is_running(self) -> bool:
        return self._running
