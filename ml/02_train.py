"""
ml/02_train.py
SmartTraffic Delhi NCR — Phase 2: Hybrid LSTM + XGBoost Training

Architecture
------------
Stage A : LSTM temporal encoder (small, anti-overfit)
          LSTM(48) -> LSTM(24) -> BN -> Dense(16) -> dual head
          - reg head  : congestion_index (MSE, weight 0.3)
          - cls head  : congestion level (sparse CCE, weight 1.0)
          Trains on SCALED sequences — learns temporal patterns.

Stage B : XGBoost hybrid classifier
          Input = LSTM embedding (16) + last raw UNSCALED timestep (16) = 32 features
          Why unscaled: XGBoost is tree-based (no gradient vanishing), and the raw
          congestion_index / speed / volume values have 0.81+ Kendall tau with labels.
          Scaling destroys this signal for tree splits.

Key finding: unscaled features are highly separable (tau=0.81). After StandardScaler,
correlation drops to near-zero — trees can't find splits. Fix: re-load unscaled
features from pipeline intermediates for the XGBoost stage.

Leakage guarantee inherited from 01_pipeline.py artifacts.
"""

import os
import json
import pickle
import subprocess

import numpy as np

ARTIFACTS = os.path.join(os.path.dirname(__file__), "artifacts")


# ─────────────────────────────────────────────────────────────
# GPU CHECK
# ─────────────────────────────────────────────────────────────
def check_gpu() -> bool:
    try:
        subprocess.run(["nvidia-smi"], check=True, capture_output=True)
        print("[OK] NVIDIA GPU detected - XGBoost will use CUDA")
        return True
    except Exception:
        print("[INFO] No CUDA GPU - XGBoost will use CPU (still fast enough)")
        return False


# ─────────────────────────────────────────────────────────────
# LOAD ARTIFACTS
# ─────────────────────────────────────────────────────────────
def load_artifacts():
    print("[STEP 1] Loading pipeline artifacts ...")
    X_train     = np.load(os.path.join(ARTIFACTS, "X_train.npy"))   # scaled sequences
    X_val       = np.load(os.path.join(ARTIFACTS, "X_val.npy"))
    X_test      = np.load(os.path.join(ARTIFACTS, "X_test.npy"))
    y_cls_train = np.load(os.path.join(ARTIFACTS, "y_cls_train.npy"))
    y_cls_val   = np.load(os.path.join(ARTIFACTS, "y_cls_val.npy"))
    y_cls_test  = np.load(os.path.join(ARTIFACTS, "y_cls_test.npy"))
    y_reg_train = np.load(os.path.join(ARTIFACTS, "y_reg_train.npy"))
    y_reg_val   = np.load(os.path.join(ARTIFACTS, "y_reg_val.npy"))

    print(f"  X_train: {X_train.shape}  X_val: {X_val.shape}  X_test: {X_test.shape}")
    assert X_train.shape[1:] == (3, 16), f"Unexpected shape: {X_train.shape}"
    return X_train, X_val, X_test, y_cls_train, y_cls_val, y_cls_test, y_reg_train, y_reg_val


# ─────────────────────────────────────────────────────────────
# LOAD UNSCALED TABULAR FEATURES FOR XGBOOST
# ─────────────────────────────────────────────────────────────
def load_unscaled_tabular():
    """
    Re-run feature engineering on raw splits to get unscaled last-timestep
    features for XGBoost. Trees don't benefit from scaling; unscaled
    congestion_index has tau=0.81 with labels — critical for accuracy.
    """
    import pandas as pd

    DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data",
                             "TrafficCongestion_MultiLocation_7000Rows.xlsx")
    TRAIN_FRAC, VAL_FRAC = 0.65, 0.10

    LABEL_MAP   = {"Low": 0, "Medium": 1, "High": 2, "Very High": 3}
    WEATHER_MAP = {"Clear": 0, "Cloudy": 1, "Fog": 2, "Rain": 3, "Heavy Rain": 4}
    FEATURE_COLS = [
        "Traffic Volume", "Avg Speed (km/h)", "Rain(mm)",
        "accident_flag", "event_flag", "Public Transport Density", "weather_enc",
        "hour_sin", "hour_cos", "dow_sin", "dow_cos",
        "is_morning_peak", "is_evening_peak", "is_weekend",
        "vol_roll3_mean", "congestion_index",
    ]
    SEQ_LEN = 3

    print("[STEP B0] Loading raw data for unscaled XGBoost features ...")
    df = pd.read_excel(DATA_PATH)
    df["Timestamp"] = pd.to_datetime(df["Timestamp"])
    df.columns = df.columns.str.strip()
    df = df.sort_values(["Location", "Timestamp"]).reset_index(drop=True)

    # Split (same logic as 01_pipeline.py)
    train_dfs, val_dfs, test_dfs = [], [], []
    for loc, group in df.groupby("Location"):
        g  = group.reset_index(drop=True)
        n  = len(g)
        t1 = int(n * TRAIN_FRAC)
        t2 = int(n * (TRAIN_FRAC + VAL_FRAC))
        train_dfs.append(g.iloc[:t1].copy())
        val_dfs.append(g.iloc[t1:t2].copy())
        test_dfs.append(g.iloc[t2:].copy())

    def engineer(df_raw):
        d = df_raw.copy()
        d["accident_flag"] = (d["Accident"].str.strip().str.lower() == "yes").astype(int)
        d["event_flag"]    = (d["Event"].str.strip().str.lower() == "yes").astype(int)
        d["weather_enc"]   = d["Weather"].str.strip().map(WEATHER_MAP).fillna(0).astype(int)
        d["label"]         = d["Congestion Level"].str.strip().map(LABEL_MAP)
        hour = d["Timestamp"].dt.hour
        dow  = d["Timestamp"].dt.dayofweek
        d["hour_sin"] = np.sin(2 * np.pi * hour / 24)
        d["hour_cos"] = np.cos(2 * np.pi * hour / 24)
        d["dow_sin"]  = np.sin(2 * np.pi * dow  / 7)
        d["dow_cos"]  = np.cos(2 * np.pi * dow  / 7)
        d["is_morning_peak"] = hour.isin([7, 8, 9, 10]).astype(int)
        d["is_evening_peak"] = hour.isin([17, 18, 19, 20]).astype(int)
        d["is_weekend"]      = (dow >= 5).astype(int)
        grp = d.groupby("Location")
        d["vol_lag1"] = grp["Traffic Volume"].shift(1)
        d["vol_lag2"] = grp["Traffic Volume"].shift(2)
        d["vol_lag3"] = grp["Traffic Volume"].shift(3)
        d["spd_lag1"] = grp["Avg Speed (km/h)"].shift(1)
        d["spd_lag2"] = grp["Avg Speed (km/h)"].shift(2)
        d["vol_roll3_mean"] = grp["Traffic Volume"].transform(
            lambda x: x.rolling(3, min_periods=1).mean())
        d["vol_roll3_std"] = grp["Traffic Volume"].transform(
            lambda x: x.rolling(3, min_periods=1).std().fillna(0))
        d["spd_roll3_mean"] = grp["Avg Speed (km/h)"].transform(
            lambda x: x.rolling(3, min_periods=1).mean())
        vol_norm = d["Traffic Volume"].clip(0, 1000) / 1000
        spd_norm = (1 - d["Avg Speed (km/h)"].clip(0, 70) / 70)
        d["congestion_index"] = 0.5 * vol_norm + 0.5 * spd_norm
        d = d.dropna(subset=FEATURE_COLS + ["label"]).reset_index(drop=True)
        return d

    import pandas as pd

    df_tr = engineer(pd.concat(train_dfs, ignore_index=True))
    df_vl = engineer(pd.concat(val_dfs,   ignore_index=True))
    df_te = engineer(pd.concat(test_dfs,  ignore_index=True))

    def build_tabular(df_split):
        """Extract last-timestep feature vector per sequence (unscaled)."""
        X_tab, y_tab = [], []
        for loc, group in df_split.groupby("Location"):
            cols = list(dict.fromkeys(FEATURE_COLS + ["label"]))
            g = group[cols].dropna().reset_index(drop=True)
            if len(g) <= SEQ_LEN:
                continue
            arr = g[FEATURE_COLS].values.astype(np.float32)
            lbl = g["label"].values.astype(np.int32)
            for i in range(SEQ_LEN, len(arr)):
                X_tab.append(arr[i])      # last (current) timestep only
                y_tab.append(lbl[i])
        return np.array(X_tab, dtype=np.float32), np.array(y_tab, dtype=np.int32)

    X_tab_tr, y_tab_tr = build_tabular(df_tr)
    X_tab_vl, y_tab_vl = build_tabular(df_vl)
    X_tab_te, y_tab_te = build_tabular(df_te)

    print(f"  Unscaled tabular shapes: train={X_tab_tr.shape}  val={X_tab_vl.shape}  test={X_tab_te.shape}")
    return X_tab_tr, X_tab_vl, X_tab_te, y_tab_tr, y_tab_vl, y_tab_te


# ─────────────────────────────────────────────────────────────
# STAGE A — LSTM TEMPORAL ENCODER
# ─────────────────────────────────────────────────────────────
def train_lstm(X_train, X_val, y_cls_train, y_cls_val, y_reg_train, y_reg_val):
    import tensorflow as tf
    from tensorflow.keras.models import Model
    from tensorflow.keras.layers import Input, LSTM, Dense, Dropout, BatchNormalization
    from tensorflow.keras.optimizers import Adam
    from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau, ModelCheckpoint
    from tensorflow.keras.regularizers import l2
    from sklearn.utils.class_weight import compute_class_weight

    print("\n[STEP 2] Building LSTM model ...")

    # Architecture (sized for ~4500 training sequences to avoid overfit)
    inp = Input(shape=(3, 16), name="seq_input")
    x   = LSTM(48, return_sequences=True,
               dropout=0.35, recurrent_dropout=0.2,
               kernel_regularizer=l2(1e-4))(inp)
    x   = LSTM(24, return_sequences=False,
               dropout=0.35,
               kernel_regularizer=l2(1e-4))(x)
    x   = BatchNormalization()(x)
    emb = Dense(16, activation="relu",
                kernel_regularizer=l2(1e-4),
                name="temporal_embedding")(x)
    emb = Dropout(0.3)(emb)

    reg_out = Dense(1, activation="sigmoid", name="cong_index_out")(emb)
    cls_out = Dense(4, activation="softmax", name="cong_level_out")(emb)

    model = Model(inputs=inp, outputs=[reg_out, cls_out])
    model.summary()

    # Class weight info (reported only — LSTM uses standard CCE)
    cw = compute_class_weight("balanced",
                              classes=np.array([0, 1, 2, 3]),
                              y=y_cls_train)
    print(f"  Class weights (applied in XGBoost): {dict(enumerate(cw.round(3)))}")

    # Compile with standard losses — LSTM learns temporal embedding, not balanced clf
    model.compile(
        optimizer=Adam(learning_rate=5e-4, clipnorm=1.0),
        loss={"cong_index_out": "mse",
              "cong_level_out": "sparse_categorical_crossentropy"},
        loss_weights={"cong_index_out": 0.3, "cong_level_out": 1.0},
        metrics={"cong_level_out": ["accuracy"]}
    )

    checkpoint_path = os.path.join(ARTIFACTS, "lstm_best.keras")
    callbacks = [
        EarlyStopping(
            monitor="val_cong_level_out_accuracy",
            mode="max",
            patience=8,
            restore_best_weights=True,
            min_delta=0.005
        ),
        ReduceLROnPlateau(
            monitor="val_cong_level_out_accuracy",
            mode="max",
            factor=0.5,
            patience=4,
            min_lr=1e-5,
            verbose=1
        ),
        ModelCheckpoint(
            checkpoint_path,
            monitor="val_cong_level_out_accuracy",
            mode="max",
            save_best_only=True,
            verbose=0
        ),
    ]

    print("\n[STEP 3] Training LSTM (max 40 epochs, early stopping patience=8) ...")
    history = model.fit(
        X_train,
        {"cong_index_out": y_reg_train, "cong_level_out": y_cls_train},
        validation_data=(X_val, {"cong_index_out": y_reg_val, "cong_level_out": y_cls_val}),
        epochs=40,
        batch_size=32,
        callbacks=callbacks,
        verbose=1
    )

    # Overfitting check
    train_acc = max(history.history["cong_level_out_accuracy"])
    val_acc   = max(history.history["val_cong_level_out_accuracy"])
    gap       = train_acc - val_acc
    print(f"\n  Train acc: {train_acc:.4f} | Val acc: {val_acc:.4f} | Gap: {gap:.4f}")
    if gap > 0.10:
        print("  [WARN] OVERFIT DETECTED (gap > 10%). Consider reducing LSTM units to (32, 16).")
    elif gap > 0.06:
        print("  [WARN] Mild overfit (gap 6-10%). Acceptable for hackathon.")
    else:
        print("  [OK] Generalization looks healthy (gap <= 6%).")

    # Save full model + embedding extractor
    model.save(os.path.join(ARTIFACTS, "lstm.keras"))
    print("  Saved lstm.keras")

    embedder = Model(inputs=model.input,
                     outputs=model.get_layer("temporal_embedding").output)
    embedder.save(os.path.join(ARTIFACTS, "embedding_extractor.keras"))
    print("  Saved embedding_extractor.keras")

    # Save training history for 03_evaluate.py (training_curve.png)
    hist_serialisable = {k: [float(v) for v in vals]
                         for k, vals in history.history.items()}
    with open(os.path.join(ARTIFACTS, "training_history.json"), "w") as f:
        json.dump(hist_serialisable, f, indent=2)
    print("  Saved training_history.json")

    return model, embedder, history, train_acc, val_acc, gap


# ─────────────────────────────────────────────────────────────
# STAGE B — XGBOOST CLASSIFIER (hybrid: LSTM emb + unscaled raw)
# ─────────────────────────────────────────────────────────────
def train_xgboost(embedder, X_train, X_val, X_test,
                  y_cls_train, y_cls_val, y_cls_test,
                  X_tab_tr, X_tab_vl, X_tab_te,
                  gpu_available: bool):
    import xgboost as xgb
    from sklearn.utils import compute_sample_weight

    print("\n[STEP 4] Extracting LSTM embeddings (from scaled sequences) ...")
    emb_train = embedder.predict(X_train, batch_size=512, verbose=0)
    emb_val   = embedder.predict(X_val,   batch_size=512, verbose=0)
    emb_test  = embedder.predict(X_test,  batch_size=512, verbose=0)
    print(f"  Embedding shape: {emb_train.shape} (N x 16)")

    # Hybrid: LSTM temporal embedding (16) + unscaled tabular last timestep (16) = 32
    # Unscaled features are critical — trees work on raw splits, not z-scores
    X_hyb_train = np.hstack([emb_train, X_tab_tr])
    X_hyb_val   = np.hstack([emb_val,   X_tab_vl])
    X_hyb_test  = np.hstack([emb_test,  X_tab_te])
    print(f"  Hybrid shape: {X_hyb_train.shape} (N x 32, emb16 + unscaled16)")

    sw_train = compute_sample_weight("balanced", y_cls_train)

    device = "cuda" if gpu_available else "cpu"
    print(f"\n[STEP 5] Training XGBoost (device={device}, 500 est, early_stop=30) ...")

    xgb_clf = xgb.XGBClassifier(
        n_estimators=500,
        max_depth=5,
        learning_rate=0.03,
        subsample=0.75,
        colsample_bytree=0.75,
        min_child_weight=5,
        gamma=0.1,
        reg_alpha=0.1,
        reg_lambda=1.0,
        eval_metric=["mlogloss", "merror"],
        early_stopping_rounds=30,
        random_state=42,
        tree_method="hist",
        device=device,
    )

    xgb_clf.fit(
        X_hyb_train, y_cls_train,
        sample_weight=sw_train,
        eval_set=[(X_hyb_val, y_cls_val)],
        verbose=50,
    )

    # Save
    with open(os.path.join(ARTIFACTS, "xgb_clf.pkl"), "wb") as f:
        pickle.dump(xgb_clf, f)
    print("  Saved xgb_clf.pkl")

    np.save(os.path.join(ARTIFACTS, "X_hyb_test.npy"),  X_hyb_test)
    np.save(os.path.join(ARTIFACTS, "X_hyb_train.npy"), X_hyb_train)
    np.save(os.path.join(ARTIFACTS, "X_hyb_val.npy"),   X_hyb_val)
    print("  Saved X_hyb_{train,val,test}.npy")

    return xgb_clf, X_hyb_test


# ─────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────
def main():
    print("=" * 60)
    print("PHASE 2 - HYBRID LSTM + XGBOOST TRAINING")
    print("=" * 60)

    gpu_available = check_gpu()

    (X_train, X_val, X_test,
     y_cls_train, y_cls_val, y_cls_test,
     y_reg_train, y_reg_val) = load_artifacts()

    # Load unscaled tabular features for XGBoost
    X_tab_tr, X_tab_vl, X_tab_te, y_tr2, y_vl2, y_te2 = load_unscaled_tabular()

    # Verify label alignment (unscaled and scaled should produce same labels)
    assert np.array_equal(y_cls_train, y_tr2), "Label mismatch train!"
    assert np.array_equal(y_cls_val,   y_vl2), "Label mismatch val!"
    assert np.array_equal(y_cls_test,  y_te2), "Label mismatch test!"
    print("  [OK] Label alignment verified between scaled and unscaled pipelines")

    model, embedder, history, train_acc, val_acc, gap = train_lstm(
        X_train, X_val, y_cls_train, y_cls_val, y_reg_train, y_reg_val
    )

    xgb_clf, X_hyb_test = train_xgboost(
        embedder, X_train, X_val, X_test,
        y_cls_train, y_cls_val, y_cls_test,
        X_tab_tr, X_tab_vl, X_tab_te,
        gpu_available
    )

    # Val sanity on XGBoost
    from sklearn.metrics import accuracy_score
    X_hyb_val = np.load(os.path.join(ARTIFACTS, "X_hyb_val.npy"))
    y_pred_val  = xgb_clf.predict(X_hyb_val)
    val_xgb_acc = accuracy_score(y_cls_val, y_pred_val)

    # Phase 2 completion report
    print("\n" + "=" * 60)
    print("=== PHASE 2 REPORT ===")
    print("=" * 60)
    print("LSTM training:")
    print(f"  Best val accuracy : {val_acc*100:.2f}%")
    print(f"  Train/val gap     : {gap*100:.2f}%  (healthy <6%, mild <10%, overfit >10%)")
    print(f"  Total epochs      : {len(history.history['cong_level_out_accuracy'])}")
    print(f"\nXGBoost training:")
    print(f"  Best round        : {xgb_clf.best_iteration}")
    print(f"  Best val mlogloss : {xgb_clf.best_score:.4f}")
    print(f"  XGBoost val acc   : {val_xgb_acc*100:.2f}%")
    print(f"\nArtifacts saved:")
    print(f"  lstm.keras, embedding_extractor.keras, lstm_best.keras")
    print(f"  xgb_clf.pkl, X_hyb_{{train,val,test}}.npy")
    print("\n[OK] Phase 2 complete. Run ml/03_evaluate.py next.")
    print("=" * 60)


if __name__ == "__main__":
    main()
