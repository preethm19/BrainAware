import pandas as pd
import numpy as np

print("Converting CSV to NPZ...")
# Load your 14-feature CSV
df = pd.read_csv(r"D:\BrainAware\processed_data\pro_unified_features.csv")

# Drop the text label because the simulator only feeds features to the model
X_features = df.drop(columns=['label']).values

# Save as compressed NumPy array
np.savez_compressed(r"D:\BrainAware\processed_data\pro_unified_features.npz", features=X_features)

print(f"Success! Saved {X_features.shape[0]} samples to pro_unified_features.npz")