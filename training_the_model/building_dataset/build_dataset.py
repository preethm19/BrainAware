import pandas as pd
import numpy as np
import pickle
from pathlib import Path
from dsp_pipeline import SingleChannelDSP

def build_master_dataset():
    print("="*60)
    print("🔨 Building 1-Channel Master Dataset (TRUE 4-CLASS PRO TIER)")
    print("="*60)

    base_dir = Path(__file__).parent.parent
    gameemo_dir = base_dir / "raw_data" / "GAMEEMO"
    deap_dir = base_dir / "raw_data" / "DEAP"
    output_file = base_dir / "processed_data" / "pro_unified_features.csv"

    (base_dir / "processed_data").mkdir(exist_ok=True)
    dsp_250 = SingleChannelDSP(sample_rate=250)
    dsp_128 = SingleChannelDSP(sample_rate=128)

    master_rows = []
    feature_cols = [f'feat_{i}' for i in range(14)]

    # ---------------------------------------------------------
    # PART A: GAMEEMO (Neutral, Relaxed, Anxious)
    # ---------------------------------------------------------
    print("\n📂 Scanning GAMEEMO directory...")
    GAME_LABEL = {'g1': 'Neutral', 'g2': 'Relaxed', 'g3': 'Anxious'}

    if gameemo_dir.exists():
        csv_files = [f for f in sorted(gameemo_dir.rglob("*.csv")) if "Preprocessed" in str(f)]
        for fpath in csv_files:
            fname = fpath.stem.lower()
            label = next((glbl for gkey, glbl in GAME_LABEL.items() if gkey in fname), None)
            if not label: continue

            try:
                df = pd.read_csv(fpath)
                if 'AF3' not in df.columns: continue
                
                channel_data = df['AF3'].dropna().values
                chunk_size = 500  # 2 sec @ 250Hz
                for i in range(0, len(channel_data) - chunk_size, chunk_size):
                    features = dsp_250.extract_14_features(channel_data[i:i + chunk_size])
                    if not np.any(np.isnan(features)) and not np.any(np.isinf(features)):
                        master_rows.append(list(features) + [label])
            except Exception:
                continue
        print(f"   ✓ GAMEEMO Processing Complete.")
    else:
        print("   ❌ GAMEEMO folder not found!")

    # ---------------------------------------------------------
    # PART B: DEAP (Stressed, Supplements Neutral/Relaxed)
    # ---------------------------------------------------------
    print("\n📂 Scanning DEAP directory...")
    if deap_dir.exists():
        dat_files = sorted(deap_dir.rglob("*.dat"))
        for fpath in dat_files:
            try:
                with open(fpath, 'rb') as f:
                    data_dict = pickle.load(f, encoding='latin1')
            except Exception:
                continue

            raw_data = data_dict['data']      # (40, 40, 8064)
            raw_labels = data_dict['labels']   # (40, 4)

            for trial in range(raw_data.shape[0]):
                fp1_data = raw_data[trial, 0, :]  # Channel 0 = Fp1
                val = raw_labels[trial, 0]
                aro = raw_labels[trial, 1]

                # THE CORRECTED PSYCHOLOGICAL MAPPING
                if aro >= 5.0 and val <= 5.0:
                    label = "Stressed"   # High Arousal, Negative Emotion
                elif aro < 5.0 and val >= 5.0:
                    label = "Relaxed"    # Low Arousal, Positive Emotion
                elif aro < 5.0 and val < 5.0:
                    label = "Neutral"    # Low Arousal, Negative/Bored Emotion
                else:
                    continue # SKIP High Arousal/High Valence (Happiness/Excitement)

                chunk_size = 256  # 2 sec @ 128Hz
                for i in range(0, len(fp1_data) - chunk_size, chunk_size):
                    features = dsp_128.extract_14_features(fp1_data[i:i + chunk_size])
                    if not np.any(np.isnan(features)) and not np.any(np.isinf(features)):
                        master_rows.append(list(features) + [label])
        print(f"   ✓ DEAP Processing Complete.")
    else:
        print("   ❌ DEAP folder not found!")

    # ---------------------------------------------------------
    # PART C: SAVE FINAL DATASET
    # ---------------------------------------------------------
    print(f"\n💾 Total 2-second windows extracted: {len(master_rows)}")
    if len(master_rows) > 0:
        final_df = pd.DataFrame(master_rows, columns=feature_cols + ['label'])
        final_df.to_csv(output_file, index=False)
        print(f"✅ SUCCESS! Dataset saved to: {output_file}")
        print(f"\n📊 4-CLASS DISTRIBUTION:")
        print(final_df['label'].value_counts())

if __name__ == "__main__":
    build_master_dataset()