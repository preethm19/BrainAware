"""
Simulated real-time EEG stream with exponential smoothing.

Produces realistic, gradually-changing mood readings by blending raw
classifier output with an exponential moving average so the UI never
shows jarring mood flips.

Usage:
    from scripts.simulated_stream import SimulatedEEGStream
    stream = SimulatedEEGStream(classifier, data_path="data/processed/unified_eeg_features.npz")
    stream.start()
    mood = stream.get_current_mood()   # thread-safe
    stream.stop()
"""

from __future__ import annotations

import threading
import time
from datetime import datetime
from pathlib import Path

import numpy as np

from scripts.eeg_classifier import EEGMoodClassifier


def _load_feature_matrix(data_path: str | Path) -> np.ndarray:
    """Load pre-computed feature rows from .npz or .csv in processed_data/."""
    path = Path(data_path)
    npz_path = path if path.suffix == ".npz" else path.with_suffix(".npz")
    if npz_path.is_file():
        npz = np.load(npz_path, allow_pickle=True)
        return npz["features"]

    csv_path = path if path.suffix == ".csv" else path.with_suffix(".csv")
    if csv_path.is_file():
        import pandas as pd

        df = pd.read_csv(csv_path)
        return df.drop(columns=["label"], errors="ignore").values

    raise FileNotFoundError(
        f"No simulated EEG data found at {npz_path} or {csv_path}. "
        "Run training_the_model/building_dataset/build_dataset.py first."
    )


class SimulatedEEGStream:
    """Background thread that classifies pre-recorded EEG features and exposes
    a smoothed mood reading via ``get_current_mood()``."""

    # Exponential smoothing factor.  Lower → slower transitions (0.15 ≈ 12-20 s).
    _ALPHA = 0.15
    # Tiny random drift amplitude to keep the display "alive"
    _DRIFT_SCALE = 0.012

    def __init__(
        self,
        classifier: EEGMoodClassifier,
        data_path: str | Path = "processed_data/pro_unified_features.npz",
        interval: float = 2.0,
        shuffle: bool = True,
    ) -> None:
        self._clf = classifier
        self._interval = interval

        self._X: np.ndarray = _load_feature_matrix(data_path)
        self._order = np.arange(len(self._X))
        if shuffle:
            np.random.RandomState(0).shuffle(self._order)

        self._lock = threading.Lock()
        self._current_mood: dict | None = None
        self._smoothed_probs: np.ndarray | None = None
        self._sample_index = 0
        self._running = False
        self._thread: threading.Thread | None = None

    # ── background loop ───────────────────────────────────────────────────────

    def _stream_loop(self) -> None:
        rng = np.random.default_rng(42)
        class_names = self._clf.class_names
        n_classes = len(class_names)

        while self._running:
            idx = self._order[self._sample_index % len(self._order)]
            raw_probs = self._clf.predict_proba(self._X[idx])
            raw_arr = np.array([raw_probs[c] for c in class_names])

            with self._lock:
                # Initialise smoothed probabilities on first reading
                if self._smoothed_probs is None:
                    self._smoothed_probs = raw_arr.copy()

                # Exponential moving average  +  tiny natural drift
                drift = rng.normal(0, self._DRIFT_SCALE, n_classes)
                self._smoothed_probs = (
                    self._ALPHA * raw_arr
                    + (1 - self._ALPHA) * self._smoothed_probs
                    + drift
                )
                # Re-normalise to valid probability distribution
                self._smoothed_probs = np.clip(self._smoothed_probs, 0, None)
                self._smoothed_probs /= self._smoothed_probs.sum() + 1e-9

                probs_dict = {c: float(p) for c, p in zip(class_names, self._smoothed_probs)}
                mood = max(probs_dict, key=probs_dict.get)

                self._current_mood = {
                    "mood": mood,
                    "confidence": probs_dict[mood],
                    "probabilities": probs_dict,
                    "timestamp": datetime.now().isoformat(timespec="seconds"),
                    "sample_index": self._sample_index,
                }
                self._sample_index += 1

            time.sleep(self._interval)

    # ── public API ────────────────────────────────────────────────────────────

    def start(self) -> None:
        if self._running:
            return
        self._running = True
        self._thread = threading.Thread(target=self._stream_loop, daemon=True)
        self._thread.start()

    def get_current_mood(self) -> dict | None:
        with self._lock:
            return self._current_mood.copy() if self._current_mood else None

    def stop(self) -> None:
        self._running = False
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=5)

    @property
    def is_running(self) -> bool:
        return self._running

    @property
    def sample_count(self) -> int:
        return self._sample_index
