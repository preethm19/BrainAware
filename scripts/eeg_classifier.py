"""
EEG Mood Classifier — loads the trained PyTorch MLP and artefacts from models/.

Usage:
    from scripts.eeg_classifier import EEGMoodClassifier
    clf = EEGMoodClassifier().load("models/")
    result = clf.predict(feature_vector_50d)
"""

from __future__ import annotations

import pickle
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn


# ═══════════════════════════════════════════════════════════════════════════════
#  Neural network — must mirror the architecture used during training (notebook 02)
# ═══════════════════════════════════════════════════════════════════════════════

class _EEGNet(nn.Module):
    """3-block residual MLP for 4-class EEG mood classification."""

    def __init__(self, n_features: int = 50, n_classes: int = 4, dropout: float = 0.3):
        super().__init__()
        self.input_proj = nn.Linear(n_features, 128)
        self.block1 = nn.Sequential(
            nn.Linear(128, 128), nn.BatchNorm1d(128), nn.ReLU(True), nn.Dropout(dropout),
        )
        self.block2 = nn.Sequential(
            nn.Linear(128, 128), nn.BatchNorm1d(128), nn.ReLU(True), nn.Dropout(dropout),
        )
        self.block3 = nn.Sequential(
            nn.Linear(128, 64), nn.BatchNorm1d(64), nn.ReLU(True), nn.Dropout(dropout),
        )
        self.head = nn.Linear(64, n_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.input_proj(x)
        x = x + self.block1(x)   # residual
        x = x + self.block2(x)   # residual
        x = self.block3(x)
        return self.head(x)


# ═══════════════════════════════════════════════════════════════════════════════
#  High-level inference wrapper
# ═══════════════════════════════════════════════════════════════════════════════

class EEGMoodClassifier:
    """Load trained artefacts and expose predict / predict_proba methods."""

    def __init__(self) -> None:
        self.model: _EEGNet | None = None
        self.scaler = None
        self.label_encoder = None
        self.class_names: list[str] | None = None
        self.feature_names: list[str] | None = None
        self._loaded = False

    # ── loading ───────────────────────────────────────────────────────────────

    def load(self, model_dir: str | Path = "models") -> "EEGMoodClassifier":
        model_dir = Path(model_dir)
        with open(model_dir / "scaler.pkl", "rb") as f:
            self.scaler = pickle.load(f)
        with open(model_dir / "label_encoder.pkl", "rb") as f:
            self.label_encoder = pickle.load(f)
        with open(model_dir / "class_names.pkl", "rb") as f:
            self.class_names = pickle.load(f)
        with open(model_dir / "feature_names.pkl", "rb") as f:
            self.feature_names = pickle.load(f)

        self.model = _EEGNet(len(self.feature_names), len(self.class_names))
        self.model.load_state_dict(
            torch.load(model_dir / "eeg_classifier.pth", weights_only=True, map_location="cpu")
        )
        self.model.eval()
        self._loaded = True
        return self

    # ── inference ─────────────────────────────────────────────────────────────

    def predict_proba(self, features: np.ndarray) -> dict[str, float]:
        """Return {class_name: probability} for a single 50-d feature vector."""
        x = np.asarray(features, dtype=np.float64).reshape(1, -1)
        x = self.scaler.transform(x)
        with torch.no_grad():
            logits = self.model(torch.tensor(x, dtype=torch.float32))
            probs = torch.softmax(logits, dim=1).squeeze().numpy()
        return {name: float(p) for name, p in zip(self.class_names, probs)}

    def predict(self, features: np.ndarray) -> dict:
        """Return {mood, confidence, probabilities} for a single feature vector."""
        probs = self.predict_proba(features)
        mood = max(probs, key=probs.get)
        return {"mood": mood, "confidence": probs[mood], "probabilities": probs}
