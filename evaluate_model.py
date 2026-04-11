import pandas as pd
import numpy as np
import torch
import torch.nn as nn
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score
import pickle
from pathlib import Path

# 1. Recreate the exact network architecture
class _EEGNet(nn.Module):
    def __init__(self, n_features: int = 14, n_classes: int = 3, dropout: float = 0.4):
        super().__init__()
        self.input_proj = nn.Linear(n_features, 64) 
        self.block1 = nn.Sequential(nn.Linear(64, 64), nn.BatchNorm1d(64), nn.ReLU(True), nn.Dropout(dropout))
        self.block2 = nn.Sequential(nn.Linear(64, 64), nn.BatchNorm1d(64), nn.ReLU(True), nn.Dropout(dropout))
        self.block3 = nn.Sequential(nn.Linear(64, 32), nn.BatchNorm1d(32), nn.ReLU(True), nn.Dropout(dropout))
        self.head = nn.Linear(32, n_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.input_proj(x)
        x = x + self.block1(x)  
        x = x + self.block2(x)  
        x = self.block3(x)
        return self.head(x)

def print_metrics():
    print("="*60)
    print("📊 Reloading Artifacts and Evaluating Metrics...")
    print("="*60)

    data_path = Path(r"processed_data\pro_unified_features.csv")
    model_dir = Path("models")

    # 2. Load the exact artifacts we generated during training
    print("[1/3] Loading Scaler and Encoders...")
    with open(model_dir / "scaler.pkl", "rb") as f: scaler = pickle.load(f)
    with open(model_dir / "label_encoder.pkl", "rb") as f: label_encoder = pickle.load(f)
    with open(model_dir / "class_names.pkl", "rb") as f: class_names = pickle.load(f)

    # 3. Load and clean the CSV EXACTLY as we did before
    print("[2/3] Loading Dataset and recreating Test Split (Seed=42)...")
    df = pd.read_csv(data_path)
    df.replace([np.inf, -np.inf], np.nan, inplace=True)
    df.dropna(inplace=True)
    
    feature_cols = [f'feat_{i}' for i in range(14)]
    X_raw = df[feature_cols].values
    y_raw = df['label'].values

    y_encoded = label_encoder.transform(y_raw)

    # CRITICAL: random_state=42 ensures we get the EXACT same test set 
    _, X_test_raw, _, y_test = train_test_split(
        X_raw, y_encoded, test_size=0.2, random_state=42, stratify=y_encoded
    )

    X_test_scaled = scaler.transform(X_test_raw)

    # 4. Load the trained PyTorch weights
    print("[3/3] Loading Model Weights...")
    model = _EEGNet(n_features=14, n_classes=len(class_names), dropout=0.4)
    model.load_state_dict(torch.load(model_dir/ "eeg_classifier.pth", weights_only=True, map_location="cpu"))
    model.eval()

    # 5. Run Inference
    print("\n🚀 Running Inference on Test Set...\n")
    with torch.no_grad():
        X_test_tensor = torch.tensor(X_test_scaled, dtype=torch.float32)
        test_predictions_logits = model(X_test_tensor)
        test_predictions = torch.argmax(test_predictions_logits, dim=1).numpy()

    # 6. Print the exact same Classification Report
    acc = accuracy_score(y_test, test_predictions)
    print(f"✅ Final Test Accuracy: {acc * 100:.2f}%\n")
    print("Detailed Classification Report (F1, Precision, Recall):")
    print("-" * 55)
    print(classification_report(y_test, test_predictions, target_names=class_names))
    print("-" * 55)

if __name__ == "__main__":
    print_metrics()