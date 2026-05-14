"""
ml/01_pipeline.py
SmartTraffic Delhi NCR — Phase 1: Leakage-Free Data Pipeline

Ground truth:
  - 7,000 rows across 16 Delhi NCR locations
  - 100-minute intervals per row
  - Classes: Low=0, Medium=1, High=2, VeryHigh=3
  - High class is minority (~10%)

Critical design: split raw time series PER LOCATION FIRST, then engineer features
within each split independently. Never cross the boundary.
"""

import os
import pickle
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler

# ─────────────────────────────────────────────
# CONSTANTS
# ─────────────────────────────────────────────
TRAIN_FRAC = 0.65
VAL_FRAC   = 0.10
SEQ_LEN    = 3   # 3 × 100 min = 5-hour look-back

ARTIFACTS_DIR = os.path.join(os.path.dirname(__file__), "artifacts")
os.makedirs(ARTIFACTS_DIR, exist_ok=True)

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data",
                         "TrafficCongestion_MultiLocation_7000Rows.xlsx")

# Exactly 16 features (no lag features in model — LSTM handles temporal dependency)
FEATURE_COLS = [
    "Traffic Volume", "Avg Speed (km/h)", "Rain(mm)",
    "accident_flag", "event_flag", "Public Transport Density", "weather_enc",
    "hour_sin", "hour_cos", "dow_sin", "dow_cos",
    "is_morning_peak", "is_evening_peak", "is_weekend",
    "vol_roll3_mean", "congestion_index"
]
assert len(FEATURE_COLS) == 16, f"Expected 16 features, got {len(FEATURE_COLS)}"

LABEL_MAP = {"Low": 0, "Medium": 1, "High": 2, "Very High": 3}
WEATHER_MAP = {"Clear": 0, "Cloudy": 1, "Fog": 2, "Rain": 3, "Heavy Rain": 4}


# ─────────────────────────────────────────────
# STEP 1: Load raw data
# ─────────────────────────────────────────────
def load_data(path: str) -> pd.DataFrame:
    print(f"Loading data from: {path}")
    df = pd.read_excel(path)
    df["Timestamp"] = pd.to_datetime(df["Timestamp"])
    df.columns = df.columns.str.strip()
    df = df.sort_values(["Location", "Timestamp"]).reset_index(drop=True)
    print(f"  Loaded {len(df)} rows, {df['Location'].nunique()} locations")
    print(f"  Date range: {df['Timestamp'].min()} -> {df['Timestamp'].max()}")
    print(f"  Columns: {list(df.columns)}")
    return df


# ─────────────────────────────────────────────
# STEP 2: Per-location time-based split (RAW — before any feature engineering)
# ─────────────────────────────────────────────
def split_per_location(df: pd.DataFrame):
    """
    Split each location's time series 80/10/10.
    Concatenate across locations AFTER splitting.
    This is the anti-leakage guarantee.
    """
    train_dfs, val_dfs, test_dfs = [], [], []

    for loc, group in df.groupby("Location"):
        g = group.reset_index(drop=True)
        n  = len(g)
        t1 = int(n * TRAIN_FRAC)
        t2 = int(n * (TRAIN_FRAC + VAL_FRAC))

        train_dfs.append(g.iloc[:t1].copy())
        val_dfs.append(g.iloc[t1:t2].copy())
        test_dfs.append(g.iloc[t2:].copy())

        print(f"  {loc}: n={n} | train={t1} | val={t2-t1} | test={n-t2}")

    df_train_raw = pd.concat(train_dfs, ignore_index=True)
    df_val_raw   = pd.concat(val_dfs,   ignore_index=True)
    df_test_raw  = pd.concat(test_dfs,  ignore_index=True)

    print(f"\nRaw split sizes — train: {len(df_train_raw)} | val: {len(df_val_raw)} | test: {len(df_test_raw)}")
    return df_train_raw, df_val_raw, df_test_raw


# ─────────────────────────────────────────────
# STEP 3: Feature engineering (applied WITHIN each split independently)
# ─────────────────────────────────────────────
def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Compute all features within the given split dataframe.
    No data crosses split boundaries — lag/rolling computed per location within split.
    """
    df = df.copy()

    # --- Encoding ---
    df["accident_flag"] = (df["Accident"].str.strip().str.lower() == "yes").astype(int)
    df["event_flag"]    = (df["Event"].str.strip().str.lower() == "yes").astype(int)
    df["weather_enc"]   = df["Weather"].str.strip().map(WEATHER_MAP).fillna(0).astype(int)

    # --- Target label ---
    df["label"] = df["Congestion Level"].str.strip().map(LABEL_MAP)

    # --- Time features (cyclical) ---
    hour = df["Timestamp"].dt.hour
    dow  = df["Timestamp"].dt.dayofweek

    df["hour_sin"] = np.sin(2 * np.pi * hour / 24)
    df["hour_cos"] = np.cos(2 * np.pi * hour / 24)
    df["dow_sin"]  = np.sin(2 * np.pi * dow  / 7)
    df["dow_cos"]  = np.cos(2 * np.pi * dow  / 7)

    df["is_morning_peak"] = hour.isin([7, 8, 9, 10]).astype(int)
    df["is_evening_peak"] = hour.isin([17, 18, 19, 20]).astype(int)
    df["is_weekend"]      = (dow >= 5).astype(int)

    # --- Lag features (per location within split — uses groupby shift) ---
    grp = df.groupby("Location")
    df["vol_lag1"] = grp["Traffic Volume"].shift(1)
    df["vol_lag2"] = grp["Traffic Volume"].shift(2)
    df["vol_lag3"] = grp["Traffic Volume"].shift(3)
    df["spd_lag1"] = grp["Avg Speed (km/h)"].shift(1)
    df["spd_lag2"] = grp["Avg Speed (km/h)"].shift(2)

    # --- Rolling features (window=3, per location within split) ---
    df["vol_roll3_mean"] = grp["Traffic Volume"].transform(
        lambda x: x.rolling(3, min_periods=1).mean()
    )
    df["vol_roll3_std"] = grp["Traffic Volume"].transform(
        lambda x: x.rolling(3, min_periods=1).std().fillna(0)
    )
    df["spd_roll3_mean"] = grp["Avg Speed (km/h)"].transform(
        lambda x: x.rolling(3, min_periods=1).mean()
    )

    # --- Congestion index (0–1 composite signal) ---
    vol_norm = df["Traffic Volume"].clip(0, 1000) / 1000
    spd_norm = (1 - df["Avg Speed (km/h)"].clip(0, 70) / 70)
    df["congestion_index"] = 0.5 * vol_norm + 0.5 * spd_norm

    # Drop NaN rows from lag features (first 1–3 rows per location will have NaN)
    df = df.dropna(subset=FEATURE_COLS + ["label"]).reset_index(drop=True)

    return df


# ─────────────────────────────────────────────
# STEP 5: Build sequences (within each split — no boundary crossing)
# ─────────────────────────────────────────────
def build_sequences(df_split: pd.DataFrame, feature_cols: list, seq_len: int = SEQ_LEN):
    """
    For each location in the split, slide a window of size seq_len.
    X[i] = rows [i-seq_len : i]  (the look-back)
    y[i] = label at row i        (what we predict)
    Sequences are built ENTIRELY within df_split — never touching other splits.
    """
    X, y_cls, y_reg = [], [], []

    for loc, group in df_split.groupby("Location"):
        # congestion_index is already inside feature_cols (last element)
        # Only add 'label' to avoid creating a duplicate 17th column
        cols_needed = list(dict.fromkeys(feature_cols + ["label"]))  # dedup, preserve order
        g = group[cols_needed].dropna().reset_index(drop=True)
        if len(g) <= seq_len:
            print(f"  WARNING: {loc} has only {len(g)} rows after dropna — skipping")
            continue

        arr = g[feature_cols].values.astype(np.float32)
        lbl = g["label"].values.astype(np.int32)
        ci_idx = feature_cols.index("congestion_index")  # column index within feature_cols
        reg = arr[:, ci_idx]  # pull congestion_index from the already-selected array

        for i in range(seq_len, len(arr)):
            X.append(arr[i - seq_len:i])
            y_cls.append(lbl[i])
            y_reg.append(reg[i])

    return np.array(X, dtype=np.float32), np.array(y_cls, dtype=np.int32), np.array(y_reg, dtype=np.float32)


# ─────────────────────────────────────────────
# LEAKAGE CHECK
# ─────────────────────────────────────────────
def check_leakage(df_train_raw: pd.DataFrame, df_val_raw: pd.DataFrame) -> bool:
    """
    For each location, verify: min(val timestamp) > max(train timestamp).
    Any violation means data leakage.
    """
    passed = True
    for loc in df_train_raw["Location"].unique():
        train_max = df_train_raw[df_train_raw["Location"] == loc]["Timestamp"].max()
        val_rows   = df_val_raw[df_val_raw["Location"] == loc]
        if len(val_rows) == 0:
            continue
        val_min = val_rows["Timestamp"].min()
        if val_min <= train_max:
            print(f"  [FAIL] LEAKAGE at {loc}: val_min={val_min} <= train_max={train_max}")
            passed = False
    return passed


# ─────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────
def main():
    print("=" * 60)
    print("PHASE 1 — DATA PIPELINE")
    print("=" * 60)

    # Step 1: Load
    df = load_data(DATA_PATH)

    # Step 2: Split (raw, before any feature engineering)
    print("\n[STEP 2] Per-location time-based split (80/10/10):")
    df_train_raw, df_val_raw, df_test_raw = split_per_location(df)

    # Step 3: Feature engineering (each split independently)
    print("\n[STEP 3] Engineering features per split (no cross-split contamination):")
    df_train = engineer_features(df_train_raw)
    df_val   = engineer_features(df_val_raw)
    df_test  = engineer_features(df_test_raw)
    print(f"  After dropna — train: {len(df_train)} | val: {len(df_val)} | test: {len(df_test)}")

    # Step 4: Feature columns verified
    print(f"\n[STEP 4] Feature columns ({len(FEATURE_COLS)}): {FEATURE_COLS}")

    # Step 5: Build sequences
    print("\n[STEP 5] Building sequences (SEQ_LEN=3, no boundary crossing):")
    X_train, y_cls_train, y_reg_train = build_sequences(df_train, FEATURE_COLS)
    X_val,   y_cls_val,   y_reg_val   = build_sequences(df_val,   FEATURE_COLS)
    X_test,  y_cls_test,  y_reg_test  = build_sequences(df_test,  FEATURE_COLS)

    print(f"  X_train: {X_train.shape}  X_val: {X_val.shape}  X_test: {X_test.shape}")
    assert X_train.shape[1] == SEQ_LEN,    f"Sequence length mismatch: {X_train.shape}"
    assert X_train.shape[2] == 16,         f"Feature count mismatch: {X_train.shape}"

    # Step 6: Scale (fit on train ONLY, transform all)
    print("\n[STEP 6] Scaling (StandardScaler fit on train only):")
    scaler = StandardScaler()
    shape_train = X_train.shape
    shape_val   = X_val.shape
    shape_test  = X_test.shape

    X_train = scaler.fit_transform(X_train.reshape(-1, 16)).reshape(shape_train)
    X_val   = scaler.transform(X_val.reshape(-1, 16)).reshape(shape_val)
    X_test  = scaler.transform(X_test.reshape(-1, 16)).reshape(shape_test)
    print(f"  Scaler fitted on {shape_train[0]} training samples × 16 features")

    # Step 7: Save artifacts
    print("\n[STEP 7] Saving artifacts:")
    save_map = {
        "X_train.npy":     X_train,
        "X_val.npy":       X_val,
        "X_test.npy":      X_test,
        "y_cls_train.npy": y_cls_train,
        "y_cls_val.npy":   y_cls_val,
        "y_cls_test.npy":  y_cls_test,
        "y_reg_train.npy": y_reg_train,
        "y_reg_val.npy":   y_reg_val,
        "y_reg_test.npy":  y_reg_test,
    }
    for fname, arr in save_map.items():
        path = os.path.join(ARTIFACTS_DIR, fname)
        np.save(path, arr)
        print(f"  Saved {fname}: {arr.shape}")

    with open(os.path.join(ARTIFACTS_DIR, "scaler.pkl"), "wb") as f:
        pickle.dump(scaler, f)
    print("  Saved scaler.pkl")

    with open(os.path.join(ARTIFACTS_DIR, "feature_cols.pkl"), "wb") as f:
        pickle.dump(FEATURE_COLS, f)
    print("  Saved feature_cols.pkl")

    # ─────────────────────────────────────────────
    # LEAKAGE CHECK
    # ─────────────────────────────────────────────
    print("\n[LEAKAGE CHECK] Verifying val timestamps > max train timestamp per location:")
    leakage_ok = check_leakage(df_train_raw, df_val_raw)
    leakage_status = "[PASS] YES - NO LEAKAGE" if leakage_ok else "[FAIL] NO - LEAKAGE DETECTED"

    # ─────────────────────────────────────────────
    # CLASS DISTRIBUTIONS
    # ─────────────────────────────────────────────
    unique_train, counts_train = np.unique(y_cls_train, return_counts=True)
    unique_val,   counts_val   = np.unique(y_cls_val,   return_counts=True)
    train_dist = dict(zip(unique_train.tolist(), counts_train.tolist()))
    val_dist   = dict(zip(unique_val.tolist(),   counts_val.tolist()))

    label_names = {0: "Low", 1: "Medium", 2: "High", 3: "VeryHigh"}
    high_count  = train_dist.get(2, 0)

    # ─────────────────────────────────────────────
    # PHASE 1 COMPLETION REPORT
    # ─────────────────────────────────────────────
    print("\n" + "=" * 60)
    print("=== PHASE 1 REPORT ===")
    print("=" * 60)
    print(f"X_train shape: {X_train.shape}")
    print(f"X_val shape:   {X_val.shape}")
    print(f"X_test shape:  {X_test.shape}")
    print(f"\nTrain class distribution:")
    for k, v in train_dist.items():
        pct = 100 * v / len(y_cls_train)
        print(f"  {label_names[k]}: {v} ({pct:.1f}%)")
    print(f"\nVal class distribution:")
    for k, v in val_dist.items():
        pct = 100 * v / len(y_cls_val)
        print(f"  {label_names[k]}: {v} ({pct:.1f}%)")
    print(f"\nLeakage check passed: {leakage_status}")
    print(f"High class count in train: {high_count}", end=" ")
    if high_count < 100:
        print("[WARN] FLAGGED: < 100 High-class samples - class weighting is CRITICAL")
    else:
        print("[OK]")
    print("=" * 60)

    if not leakage_ok:
        raise RuntimeError("LEAKAGE DETECTED - do NOT proceed to Phase 2. Fix the split logic.")

    print("\n[OK] Phase 1 complete. All artifacts saved to ml/artifacts/")
    print("   Proceed to Phase 2: ml/02_train.py")


if __name__ == "__main__":
    main()
