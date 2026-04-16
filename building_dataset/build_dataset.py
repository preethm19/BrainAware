import serial
import time
import numpy as np
import pandas as pd
from scipy import signal, stats
import os
import collections

# ==========================================
# 1. DUAL CHANNEL DSP ENGINE
# ==========================================
class DualChannelDSP:
    def __init__(self, sample_rate=250):
        self.fs = sample_rate
        self.bands = {'Delta': (1.0, 4.0), 'Theta': (4.0, 8.0), 'Alpha': (8.0, 12.0), 'Beta': (12.0, 30.0), 'Gamma': (30.0, 64.0)}
        
    def filter_noise(self, raw_data):
        """Bandpass (1-50Hz) and Notch (50Hz) filter"""
        b_notch, a_notch = signal.iirnotch(50.0, Q=30, fs=self.fs)
        notched = signal.filtfilt(b_notch, a_notch, raw_data)
        b_bp, a_bp = signal.butter(4, [1.0, 50.0], btype='bandpass', fs=self.fs)
        return signal.filtfilt(b_bp, a_bp, notched)

    def _calculate_hjorth(self, x):
        dx, ddx = np.diff(x), np.diff(np.diff(x))
        act = np.var(x)
        mob = np.sqrt(np.var(dx) / (act + 1e-9))
        comp = np.sqrt(np.var(ddx) / (np.var(dx) + 1e-9)) / (mob + 1e-9)
        return act, mob, comp

    def extract_14_features(self, raw_window):
        """Extracts 14 features for a SINGLE channel"""
        clean_signal = self.filter_noise(raw_window)
        freqs, psd = signal.welch(clean_signal, self.fs, nperseg=len(clean_signal))
        
        band_powers = {}
        features = []
        
        # 1. Band Powers
        for band, (low, high) in self.bands.items():
            idx = np.logical_and(freqs >= low, freqs <= high)
            power = np.sum(psd[idx])
            band_powers[band] = power
            features.append(np.log10(power + 1e-9))
            
        # 2. Ratios
        features.append(np.log10((band_powers['Beta'] / (band_powers['Alpha'] + 1e-9)) + 1e-9))
        features.append(np.log10((band_powers['Theta'] / (band_powers['Beta'] + 1e-9)) + 1e-9))
        
        # 3. Statistical & Time Domain
        features.append(np.var(clean_signal))               
        features.append(stats.skew(clean_signal))           
        features.append(stats.kurtosis(clean_signal))       
        features.append(np.sqrt(np.mean(clean_signal**2)))  
        
        # 4. Hjorth
        act, mob, comp = self._calculate_hjorth(clean_signal)
        features.extend([np.log10(act + 1e-9), mob, comp])
        
        return features

    def process_dual_window(self, ch1_window, ch2_window):
        """Processes both channels and returns 28 features"""
        ch1_feat = self.extract_14_features(ch1_window)
        ch2_feat = self.extract_14_features(ch2_window)
        return ch1_feat + ch2_feat # Concatenate arrays to 28 length

# ==========================================
# 2. DATA COLLECTION LOOP
# ==========================================
def collect_data():
    # Setup
    COM_PORT = 'COM6' # Change to your Arduino COM port
    BAUD_RATE = 115200
    CSV_FILE = 'custom_eeg_dataset.csv'
    TARGET_ROWS = 1500
    
    # 2 seconds = 500 samples. 0.5s overlap step = 125 samples.
    WINDOW_SIZE = 500
    STEP_SIZE = 125 
    
    print("🧠 NEUROFORGE CALIBRATION SUITE")
    print("--------------------------------")
    target_label = input("Enter the state you are recording (Focus, Calm, Creative, Neutral): ").strip().capitalize()
    
    if target_label not in ["Focus", "Calm", "Creative", "Neutral"]:
        print("❌ Invalid state. Please use Focus, Calm, Creative, or Neutral.")
        return

    dsp = DualChannelDSP()
    ch1_buffer = collections.deque(maxlen=WINDOW_SIZE)
    ch2_buffer = collections.deque(maxlen=WINDOW_SIZE)
    
    extracted_rows = []
    
    print(f"\n🔌 Opening {COM_PORT}...")
    try:
        ser = serial.Serial(COM_PORT, BAUD_RATE, timeout=1)
        time.sleep(2)
        print(f"✅ Connected. Starting 12.5 minute recording for '{target_label}'...")
        print("Relax, focus on the task, and try not to blink excessively.")
        
        while len(extracted_rows) < TARGET_ROWS:
            line = ser.readline().decode('utf-8').strip()
            
            if ',' in line:
                try:
                    v1, v2 = map(int, line.split(','))
                    ch1_buffer.append(v1)
                    ch2_buffer.append(v2)
                    
                    # Once we hit exactly 2 seconds of data...
                    if len(ch1_buffer) == WINDOW_SIZE:
                        # 1. Snapshot the window
                        w1 = np.array(ch1_buffer)
                        w2 = np.array(ch2_buffer)
                        
                        # 2. Extract 28 features
                        features = dsp.process_dual_window(w1, w2)
                        
                        # 3. Save it if the math didn't corrupt (no NaNs)
                        if not np.any(np.isnan(features)) and not np.any(np.isinf(features)):
                            row = list(features) + [target_label]
                            extracted_rows.append(row)
                            
                            # Print progress every 100 rows
                            if len(extracted_rows) % 100 == 0:
                                print(f"📊 Progress: {len(extracted_rows)} / {TARGET_ROWS} rows captured.")
                        
                        # 4. SLIDING WINDOW LOGIC
                        # Pop the oldest 125 samples (0.5s) to slide the window forward
                        for _ in range(STEP_SIZE):
                            ch1_buffer.popleft()
                            ch2_buffer.popleft()
                            
                except ValueError:
                    pass # Ignore broken serial lines
                    
    except KeyboardInterrupt:
        print("\n⏹️ Recording stopped manually.")
    except Exception as e:
        print(f"❌ Error: {e}")
    finally:
        if 'ser' in locals() and ser.is_open:
            ser.close()
            
    # ==========================================
    # 3. SAVE TO CSV (APPEND OR CREATE)
    # ==========================================
    if extracted_rows:
        feature_cols = [f'feat_{i}' for i in range(28)]
        new_df = pd.DataFrame(extracted_rows, columns=feature_cols + ['label'])
        
        if os.path.exists(CSV_FILE):
            existing_df = pd.read_csv(CSV_FILE)
            combined_df = pd.concat([existing_df, new_df], ignore_index=True)
            combined_df.to_csv(CSV_FILE, index=False)
            print(f"💾 Appended {len(new_df)} rows to {CSV_FILE}. File now has {len(combined_df)} rows total!")
        else:
            new_df.to_csv(CSV_FILE, index=False)
            print(f"💾 Created {CSV_FILE} with {len(new_df)} rows!")

if __name__ == '__main__':
    collect_data()