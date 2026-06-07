"""Convert processed_data CSV → NPZ for SimulatedEEGStream."""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "processed_data" / "pro_unified_features.csv"
NPZ_PATH = ROOT / "processed_data" / "pro_unified_features.npz"

print("Converting CSV to NPZ...")
df = pd.read_csv(CSV_PATH)
X_features = df.drop(columns=["label"], errors="ignore").values
np.savez_compressed(NPZ_PATH, features=X_features)
print(f"Success! Saved {X_features.shape[0]} samples to {NPZ_PATH}")
