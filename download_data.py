"""
BrainAware - Automatic Dataset Downloader
Run this once after cloning the repo to download required EEG datasets.
"""

import os
import urllib.request
import zipfile
from pathlib import Path

DATA_DIR = Path("data")
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"

def create_dirs():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    print("✅ Data directories created.")

def download_file(url, filename):
    filepath = RAW_DIR / filename
    if filepath.exists():
        print(f"✅ {filename} already exists. Skipping download.")
        return
    
    print(f"Downloading {filename}...")
    try:
        urllib.request.urlretrieve(url, filepath)
        print(f"✅ Downloaded {filename}")
    except Exception as e:
        print(f"❌ Failed to download {filename}: {e}")

def main():
    print("🚀 Starting BrainAware Dataset Download...\n")
    create_dirs()

    # === Recommended Public EEG Datasets for Mental Health / Stress / Mood ===
    
    # 1. EEG Stress Detection Dataset (features + labels) - Small & Easy
    download_file(
        "https://archive.ics.uci.edu/ml/machine-learning-databases/00380/EEG%20Stress%20Detection%20Dataset.zip",
        "eeg_stress_detection.zip"
    )
    
    # 2. SAM 40 - Stress and Affect Monitoring (Good for simulation)
    # Note: Some datasets need manual download from Kaggle. This script handles direct links.
    print("\n📌 Note: Some high-quality EEG datasets are only available on Kaggle.")
    print("   Please download the following manually and place them in data/raw/:")
    print("   1. 'EEG Stress Recognition' or 'SAM40 Stress Dataset' from Kaggle")
    print("   2. 'Mental Health EEG Dataset' or 'EEG Depression Dataset'")
    print("   After downloading, unzip them into data/raw/ folder.\n")

    print("✅ Dataset download process completed!")
    print("Next step: Run the data preparation notebook (01_data_preparation.ipynb)")

if __name__ == "__main__":
    main()