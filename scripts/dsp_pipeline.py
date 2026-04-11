import numpy as np
import pandas as pd
from scipy import signal
import scipy.stats as stats

class SingleChannelDSP:
    def __init__(self, sample_rate=250):
        self.fs = sample_rate
        self.bands = {
            'Delta': (1.0, 4.0),
            'Theta': (4.0, 8.0),
            'Alpha': (8.0, 12.0),
            'Beta':  (12.0, 30.0),
            'Gamma': (30.0, 64.0)
        }
        
    def filter_noise(self, raw_data):
        """Apply Notch (50Hz) and Bandpass (1-50Hz) to clean the signal."""
        b_notch, a_notch = signal.iirnotch(50.0, Q=30, fs=self.fs)
        notched = signal.filtfilt(b_notch, a_notch, raw_data)
        
        b_bp, a_bp = signal.butter(4, [1.0, 50.0], btype='bandpass', fs=self.fs)
        return signal.filtfilt(b_bp, a_bp, notched)

    def _calculate_hjorth(self, x):
        """Calculates Activity, Mobility, and Complexity."""
        dx = np.diff(x)
        ddx = np.diff(dx)
        
        var_zero = np.var(x)
        var_d1 = np.var(dx)
        var_d2 = np.var(ddx)
        
        activity = var_zero
        mobility = np.sqrt(var_d1 / (activity + 1e-9))
        complexity = np.sqrt(var_d2 / (var_d1 + 1e-9)) / (mobility + 1e-9)
        return activity, mobility, complexity

    def extract_14_features(self, single_channel_data):
        """
        PRO 1-Channel Extraction: 14 Highly Engineered Features.
        """
        clean_signal = self.filter_noise(single_channel_data)
        features = []
        
        # --- 1. FREQUENCY DOMAIN (5 Bands + 2 Ratios) = 7 Features ---
        freqs, psd = signal.welch(clean_signal, fs=self.fs, nperseg=min(len(clean_signal), self.fs * 2))
        band_powers = {}
        for band_name, (low, high) in self.bands.items():
            idx_band = np.logical_and(freqs >= low, freqs <= high)
            power = np.trapezoid(psd[idx_band], freqs[idx_band])
            band_powers[band_name] = power
            features.append(np.log10(power + 1e-9))
            
        # Ratios (Crucial for Stress/Anxiety detection)
        beta_alpha = band_powers['Beta'] / (band_powers['Alpha'] + 1e-9)
        theta_beta = band_powers['Theta'] / (band_powers['Beta'] + 1e-9)
        features.append(np.log10(beta_alpha + 1e-9))
        features.append(np.log10(theta_beta + 1e-9))

        # --- 2. STATISTICAL MOMENTS = 4 Features ---
        features.append(np.var(clean_signal))               # Variance
        features.append(stats.skew(clean_signal))           # Skewness
        features.append(stats.kurtosis(clean_signal))       # Kurtosis
        features.append(np.sqrt(np.mean(clean_signal**2)))  # RMS

        # --- 3. HJORTH PARAMETERS = 3 Features ---
        act, mob, comp = self._calculate_hjorth(clean_signal)
        features.extend([np.log10(act + 1e-9), mob, comp])

        return np.array(features)

    def filter_bands(self, raw_data):
        """Return the cleaned signal and per-band filtered waveforms as numpy arrays.

        Returns
        -------
        dict : {'raw': ndarray, 'delta': ndarray, 'theta': ndarray,
                'alpha': ndarray, 'beta': ndarray, 'gamma': ndarray}
        """
        clean = self.filter_noise(raw_data)
        result = {'raw': clean}
        for band_name, (low, high) in self.bands.items():
            b, a = signal.butter(4, [low, high], btype='bandpass', fs=self.fs)
            result[band_name.lower()] = signal.filtfilt(b, a, clean)
        return result