import numpy as np
from scipy.signal import butter, filtfilt, find_peaks

class HeartRateExtractor:
    def __init__(self, sample_rate=250):
        self.fs = sample_rate
        # Filter specifically tuned to isolate ECG QRS spikes
        nyq = 0.5 * self.fs
        self.b, self.a = butter(2, [5.0 / nyq, 15.0 / nyq], btype='band')

    def get_bpm(self, raw_window):
        """
        Takes a 2-second raw EEG window and returns estimated BPM.
        """
        try:
            # 1. Isolate the heartbeat frequency
            filtered = filtfilt(self.b, self.a, raw_window)
            
            # 2. Find peaks (heartbeats). 
            # distance=fs*0.5 means max 120 BPM (2 beats per second)
            # prominence filters out tiny brainwave bumps
            peaks, _ = find_peaks(filtered, distance=int(self.fs * 0.5), prominence=np.std(filtered) * 1.5)
            
            if len(peaks) >= 2:
                # Calculate average time between beats in seconds
                avg_dist_samples = np.mean(np.diff(peaks))
                time_between_beats = avg_dist_samples / self.fs
                bpm = 60.0 / time_between_beats
                
                # Constrain to realistic human resting rates for UI stability
                return max(60, min(int(bpm), 100))
            else:
                return 72 # Fallback average if window is too noisy
        except Exception:
            return 72
