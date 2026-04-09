import pandas as pd
import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import classification_report, accuracy_score
from imblearn.over_sampling import SMOTE
import pickle
from pathlib import Path

# ==========================================
# 1. THE 1-CHANNEL PRO ARCHITECTURE
# ==========================================
class _EEGNet(nn.Module):
    def __init__(self, n_features: int = 14, n_classes: int = 4, dropout: float = 0.4):
        super().__init__()
        # Input bottlenecked to 14 features, expanding to 64
        self.input_proj = nn.Linear(n_features, 64) 
        self.block1 = nn.Sequential(nn.Linear(64, 64), nn.BatchNorm1d(64), nn.ReLU(True), nn.Dropout(dropout))
        self.block2 = nn.Sequential(nn.Linear(64, 64), nn.BatchNorm1d(64), nn.ReLU(True), nn.Dropout(dropout))
        self.block3 = nn.Sequential(nn.Linear(64, 32), nn.BatchNorm1d(32), nn.ReLU(True), nn.Dropout(dropout))
        self.head = nn.Linear(32, n_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.input_proj(x)
        x = x + self.block1(x)  # Residual connection
        x = x + self.block2(x)  # Residual connection
        x = self.block3(x)
        return self.head(x)

def train_model():
    print("="*60)
    print("🧠 Starting 1-Channel EEG Model Training Pipeline (PRO TIER)")
    print("="*60)
    
    # ==========================================
    # 2. DATA LOADING & SANITIZATION
    # ==========================================
    data_path = Path(r"D:\BrainAware\training_the_model\processed_data\pro_unified_features.csv")
    print(f"Loading dataset from: {data_path}...")
    df = pd.read_csv(data_path)
    
    # CRITICAL: Clean infinite values caused by log transforms in DSP
    df.replace([np.inf, -np.inf], np.nan, inplace=True)
    df.dropna(inplace=True)
    
    feature_cols = [f'feat_{i}' for i in range(14)]
    X_raw = df[feature_cols].values
    y_raw = df['label'].values

    print(f"Clean Dataset Shape: {X_raw.shape[0]} samples, {X_raw.shape[1]} features.")

    # ==========================================
    # 3. LABEL ENCODING & SPLITTING
    # ==========================================
    label_encoder = LabelEncoder()
    y_encoded = label_encoder.fit_transform(y_raw)
    class_names = label_encoder.classes_.tolist()

    X_train_raw, X_test_raw, y_train, y_test = train_test_split(
        X_raw, y_encoded, test_size=0.2, random_state=42, stratify=y_encoded
    )

    # ==========================================
    # 4. SMOTE BALANCING
    # ==========================================
    print("\n⚖️ Balancing Dataset with SMOTE...")
    smote = SMOTE(random_state=42)
    X_train_balanced, y_train_balanced = smote.fit_resample(X_train_raw, y_train)
    
    unique, counts = np.unique(y_train_balanced, return_counts=True)
    print(f"   Balanced Class Distribution: {dict(zip(class_names, counts))}")

    # ==========================================
    # 5. SCALING & LOADERS
    # ==========================================
    print("\n📏 Scaling Data...")
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train_balanced)
    X_test_scaled = scaler.transform(X_test_raw)

    train_dataset = TensorDataset(torch.tensor(X_train_scaled, dtype=torch.float32), torch.tensor(y_train_balanced, dtype=torch.long))
    train_loader = DataLoader(train_dataset, batch_size=128, shuffle=True)

    # ==========================================
    # 6. TRAINING LOOP
    # ==========================================
    model = _EEGNet(n_features=14, n_classes=len(class_names), dropout=0.4)
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=0.0005) 

    epochs = 70 
    print("\n🚀 Beginning Training Loop...")
    model.train()
    for epoch in range(epochs):
        total_loss = 0
        for batch_X, batch_y in train_loader:
            optimizer.zero_grad()
            outputs = model(batch_X)
            loss = criterion(outputs, batch_y)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()
        
        if (epoch + 1) % 10 == 0 or epoch == 0:
            print(f"   Epoch [{epoch+1:02d}/{epochs}] | Loss: {total_loss/len(train_loader):.4f}")

    # ==========================================
    # 7. EVALUATION
    # ==========================================
    print("\n📊 Evaluating Model on Holdout Test Set...")
    model.eval()
    with torch.no_grad():
        X_test_tensor = torch.tensor(X_test_scaled, dtype=torch.float32)
        test_predictions_logits = model(X_test_tensor)
        test_predictions = torch.argmax(test_predictions_logits, dim=1).numpy()

    acc = accuracy_score(y_test, test_predictions)
    print(f"\n✅ Final Test Accuracy: {acc * 100:.2f}%\n")
    print("Detailed Classification Report (F1, Precision, Recall):")
    print("-" * 55)
    print(classification_report(y_test, test_predictions, target_names=class_names))
    print("-" * 55)

    # ==========================================
    # 8. EXPORT ARTIFACTS
    # ==========================================
    out_dir = Path("models")
    out_dir.mkdir(exist_ok=True)

    print("\n💾 Exporting all 5 production artifacts to /models...")
    torch.save(model.state_dict(), out_dir / "eeg_classifier.pth")
    with open(out_dir / "scaler.pkl", "wb") as f: pickle.dump(scaler, f)
    with open(out_dir / "label_encoder.pkl", "wb") as f: pickle.dump(label_encoder, f)
    with open(out_dir / "class_names.pkl", "wb") as f: pickle.dump(class_names, f)
    
    # THIS IS CRITICAL FOR THE INFERENCE SCRIPT TO ADAPT TO 14 FEATURES
    with open(out_dir / "feature_names.pkl", "wb") as f: pickle.dump(feature_cols, f)

    print("🎉 Training complete! Artifacts are ready for run_app.py.")

if __name__ == "__main__":
    train_model()