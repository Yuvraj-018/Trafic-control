"""
ml/03_evaluate.py
SmartTraffic Delhi NCR — Phase 2: Evaluation & Defensible Metrics

Produces:
  ml/artifacts/eval_metrics.json          <- numbers you cite on stage
  ml/artifacts/confusion_matrix.png       <- row-normalised heatmap
  ml/artifacts/feature_importance.png     <- top-15 XGBoost gain, labelled
  ml/artifacts/training_curve.png         <- val acc curve + test acc dashed line

Run AFTER 02_train.py has completed.
"""

import os
import json
import pickle
import numpy as np
import matplotlib
matplotlib.use("Agg")                           # no display required
import matplotlib.pyplot as plt
import matplotlib.ticker as mtick
import seaborn as sns

from sklearn.metrics import (
    accuracy_score, f1_score, roc_auc_score,
    classification_report, confusion_matrix
)

ARTIFACTS = os.path.join(os.path.dirname(__file__), "artifacts")
CLASSES   = ["Low", "Medium", "High", "Very High"]


# ─────────────────────────────────────────────────────────────
# LOAD
# ─────────────────────────────────────────────────────────────
def load_everything():
    print("[STEP 1] Loading artifacts ...")
    from tensorflow.keras.models import load_model   # lazy import

    X_test     = np.load(os.path.join(ARTIFACTS, "X_test.npy"))
    y_cls_test = np.load(os.path.join(ARTIFACTS, "y_cls_test.npy"))
    print(f"  X_test: {X_test.shape}  |  test samples: {len(y_cls_test)}")

    embedder_path = os.path.join(ARTIFACTS, "embedding_extractor.keras")
    embedder = load_model(embedder_path, compile=False)
    print(f"  Loaded embedding_extractor.keras")

    xgb_path = os.path.join(ARTIFACTS, "xgb_clf.pkl")
    with open(xgb_path, "rb") as f:
        xgb_clf = pickle.load(f)
    print(f"  Loaded xgb_clf.pkl")

    # Load history if it was saved, else None
    hist_path = os.path.join(ARTIFACTS, "training_history.json")
    history = None
    if os.path.exists(hist_path):
        with open(hist_path) as f:
            history = json.load(f)
        print(f"  Loaded training_history.json")
    else:
        print(f"  [WARN] training_history.json not found - training_curve.png will be skipped")

    return X_test, y_cls_test, embedder, xgb_clf, history


# ─────────────────────────────────────────────────────────────
# INFERENCE
# ─────────────────────────────────────────────────────────────
def run_inference(X_test, embedder, xgb_clf):
    print("\n[STEP 2] Running hybrid inference on test set ...")

    # Check if pre-built hybrid test set exists (built in 02_train.py with unscaled features)
    hyb_path = os.path.join(ARTIFACTS, "X_hyb_test.npy")
    if os.path.exists(hyb_path):
        X_hyb_test = np.load(hyb_path)
        print(f"  Loaded pre-built X_hyb_test: {X_hyb_test.shape} (LSTM emb + unscaled tabular)")
    else:
        # Fallback: recompute from scaled sequences (lower accuracy — use for debugging only)
        print("  [WARN] X_hyb_test.npy not found — falling back to scaled sequences")
        emb_test   = embedder.predict(X_test, batch_size=512, verbose=0)
        X_hyb_test = np.hstack([emb_test, X_test[:, -1, :]])

    y_pred  = xgb_clf.predict(X_hyb_test)
    y_proba = xgb_clf.predict_proba(X_hyb_test)
    print(f"  Predictions shape: {y_pred.shape}")
    return y_pred, y_proba, X_hyb_test


# ─────────────────────────────────────────────────────────────
# METRICS
# ─────────────────────────────────────────────────────────────
def compute_metrics(y_true, y_pred, y_proba):
    print("\n[STEP 3] Computing metrics ...")

    acc = accuracy_score(y_true, y_pred)
    f1  = f1_score(y_true, y_pred, average="macro")
    try:
        auc = roc_auc_score(y_true, y_proba, multi_class="ovr", average="macro")
    except Exception:
        auc = 0.0   # can fail if a class is absent in test set

    report_dict = classification_report(
        y_true, y_pred,
        target_names=CLASSES,
        output_dict=True,
        zero_division=0
    )

    per_class_f1    = {c: round(report_dict[c]["f1-score"],    4) for c in CLASSES}
    per_class_recall= {c: round(report_dict[c]["recall"],      4) for c in CLASSES}
    high_recall     = per_class_recall.get("High", 0.0)
    high_f1         = per_class_f1.get("High", 0.0)

    metrics = {
        "accuracy":        round(acc, 4),
        "f1_macro":        round(f1,  4),
        "auc_roc":         round(auc, 4),
        "per_class_f1":    per_class_f1,
        "per_class_recall":per_class_recall,
        "test_set_size":   int(len(y_true)),
        "high_class_recall": round(high_recall, 4),
        "high_class_f1":     round(high_f1, 4),
    }

    out_path = os.path.join(ARTIFACTS, "eval_metrics.json")
    with open(out_path, "w") as f:
        json.dump(metrics, f, indent=2)
    print(f"  Saved eval_metrics.json")

    print("\n  Classification Report:")
    print(classification_report(y_true, y_pred, target_names=CLASSES, zero_division=0))

    if high_recall < 0.50:
        print(f"  [WARN] High class recall = {high_recall:.2f} < 0.50 — flag this in presentation")
    else:
        print(f"  [OK] High class recall = {high_recall:.2f}")

    return metrics


# ─────────────────────────────────────────────────────────────
# PLOT 1: Confusion Matrix
# ─────────────────────────────────────────────────────────────
def plot_confusion_matrix(y_true, y_pred, acc):
    print("\n[PLOT 1] Confusion matrix ...")
    cm = confusion_matrix(y_true, y_pred, normalize="true")   # row-normalised = recall per class

    fig, ax = plt.subplots(figsize=(7, 5.5))
    sns.heatmap(
        cm, annot=True, fmt=".2f",
        cmap="Blues",
        xticklabels=CLASSES, yticklabels=CLASSES,
        linewidths=0.5, linecolor="#cccccc",
        ax=ax, vmin=0, vmax=1,
        annot_kws={"size": 12}
    )
    ax.set_xlabel("Predicted Label", fontsize=12, labelpad=8)
    ax.set_ylabel("True Label",      fontsize=12, labelpad=8)
    ax.set_title(
        f"Confusion Matrix (row-normalised recall)  |  Test Accuracy: {acc*100:.1f}%",
        fontsize=12, pad=12
    )
    plt.tight_layout()
    out = os.path.join(ARTIFACTS, "confusion_matrix.png")
    fig.savefig(out, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  Saved confusion_matrix.png")


# ─────────────────────────────────────────────────────────────
# PLOT 2: Feature Importance
# ─────────────────────────────────────────────────────────────
def plot_feature_importance(xgb_clf):
    print("\n[PLOT 2] Feature importance ...")

    FEATURE_COLS = [
        "Traffic Volume", "Avg Speed (km/h)", "Rain(mm)",
        "accident_flag", "event_flag", "Public Transport Density", "weather_enc",
        "hour_sin", "hour_cos", "dow_sin", "dow_cos",
        "is_morning_peak", "is_evening_peak", "is_weekend",
        "vol_roll3_mean", "congestion_index",
    ]
    # 32-feature hybrid: first 16 = LSTM embeddings, last 16 = raw tabular
    feat_names = [f"LSTM_emb_{i}" for i in range(16)] + FEATURE_COLS

    gain = xgb_clf.get_booster().get_score(importance_type="gain")
    # Map internal f0..f31 → readable names
    named_gain = {}
    for k, v in gain.items():
        idx = int(k[1:])
        name = feat_names[idx] if idx < len(feat_names) else k
        named_gain[name] = v

    # Top 15 by gain
    sorted_feats = sorted(named_gain.items(), key=lambda x: x[1], reverse=True)[:15]
    names  = [f[0] for f in sorted_feats]
    values = [f[1] for f in sorted_feats]

    # Colour: LSTM embeddings in blue, tabular in teal
    colors = ["#3b82f6" if n.startswith("LSTM_emb") else "#14b8a6" for n in names]

    fig, ax = plt.subplots(figsize=(9, 6))
    bars = ax.barh(range(len(names)), values, color=colors, edgecolor="none", height=0.6)
    ax.set_yticks(range(len(names)))
    ax.set_yticklabels(names, fontsize=10)
    ax.invert_yaxis()
    ax.set_xlabel("XGBoost Gain", fontsize=11)
    ax.set_title("Top 15 Features by XGBoost Gain\n(blue = LSTM embedding | teal = raw tabular)", fontsize=12)

    # Value labels
    for bar, val in zip(bars, values):
        ax.text(val + max(values) * 0.01, bar.get_y() + bar.get_height() / 2,
                f"{val:.1f}", va="center", fontsize=8, color="#374151")

    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    plt.tight_layout()
    out = os.path.join(ARTIFACTS, "feature_importance.png")
    fig.savefig(out, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  Saved feature_importance.png")


# ─────────────────────────────────────────────────────────────
# PLOT 3: Training Curve
# ─────────────────────────────────────────────────────────────
def plot_training_curve(history, test_acc):
    if history is None:
        print("\n[PLOT 3] Skipped — no training_history.json found")
        return

    print("\n[PLOT 3] Training curve ...")
    val_acc = history.get("val_cong_level_out_accuracy", [])
    if not val_acc:
        print("  [WARN] val_cong_level_out_accuracy not in history — skipping")
        return

    best_val = max(val_acc)
    epochs   = list(range(1, len(val_acc) + 1))

    fig, ax = plt.subplots(figsize=(9, 5))
    ax.plot(epochs, [v * 100 for v in val_acc],
            color="#6366f1", linewidth=2.2, label="Val Accuracy")
    ax.axhline(test_acc * 100, color="#ef4444", linestyle="--", linewidth=1.8,
               label=f"Test Accuracy = {test_acc*100:.1f}%")
    ax.axvline(val_acc.index(best_val) + 1, color="#94a3b8",
               linestyle=":", linewidth=1.2, label=f"Best val epoch")

    ax.yaxis.set_major_formatter(mtick.PercentFormatter())
    ax.set_xlabel("Epoch", fontsize=11)
    ax.set_ylabel("Accuracy", fontsize=11)
    ax.set_title(
        f"Validation Accuracy During Training — Best: {best_val*100:.1f}%",
        fontsize=12, pad=10
    )
    ax.legend(fontsize=10)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(axis="y", alpha=0.3)
    plt.tight_layout()
    out = os.path.join(ARTIFACTS, "training_curve.png")
    fig.savefig(out, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  Saved training_curve.png")


# ─────────────────────────────────────────────────────────────
# PHASE 2 COMPLETION REPORT
# ─────────────────────────────────────────────────────────────
def print_phase2_report(metrics, history, xgb_clf):
    print("\n" + "=" * 60)
    print("=== PHASE 2 REPORT ===")
    print("=" * 60)

    if history:
        val_acc_hist = history.get("val_cong_level_out_accuracy", [])
        train_acc_hist = history.get("cong_level_out_accuracy", [])
        best_val  = max(val_acc_hist) if val_acc_hist else 0.0
        best_train= max(train_acc_hist) if train_acc_hist else 0.0
        gap       = best_train - best_val
        n_epochs  = len(val_acc_hist)
        gap_label = "HEALTHY" if gap <= 0.06 else ("MILD" if gap <= 0.10 else "OVERFIT")
        print("LSTM training:")
        print(f"  Best val accuracy : {best_val*100:.2f}%  (epoch {val_acc_hist.index(best_val)+1} of {n_epochs})")
        print(f"  Train/val gap     : {gap*100:.2f}%  -> {gap_label}")
        print(f"  Stopped at epoch  : {n_epochs}")

    print(f"\nXGBoost training:")
    print(f"  Best round        : {xgb_clf.best_iteration}")
    print(f"  Best val mlogloss : {xgb_clf.best_score:.4f}")

    print(f"\nTEST SET - HOLD-OUT METRICS (stage numbers):")
    print(f"  Accuracy          : {metrics['accuracy']*100:.2f}%")
    print(f"  F1 Macro          : {metrics['f1_macro']:.4f}")
    print(f"  AUC-ROC           : {metrics['auc_roc']:.4f}")
    print(f"  High class recall : {metrics['high_class_recall']:.2f}", end="  ")
    if metrics["high_class_recall"] < 0.50:
        print("[FLAG: < 0.50]")
    else:
        print("[OK]")
    print(f"  High class F1     : {metrics['high_class_f1']:.2f}")

    print(f"\nArtifacts:")
    for fname in ["lstm.keras", "embedding_extractor.keras", "xgb_clf.pkl",
                  "eval_metrics.json", "confusion_matrix.png",
                  "feature_importance.png", "training_curve.png"]:
        path  = os.path.join(ARTIFACTS, fname)
        exist = "[OK]" if os.path.exists(path) else "[MISSING]"
        print(f"  {exist}  {fname}")

    print("=" * 60)


# ─────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────
def main():
    print("=" * 60)
    print("PHASE 2 - EVALUATION")
    print("=" * 60)

    X_test, y_cls_test, embedder, xgb_clf, history = load_everything()

    y_pred, y_proba, X_hyb_test = run_inference(X_test, embedder, xgb_clf)

    metrics = compute_metrics(y_cls_test, y_pred, y_proba)

    plot_confusion_matrix(y_cls_test, y_pred, metrics["accuracy"])
    plot_feature_importance(xgb_clf)
    plot_training_curve(history, metrics["accuracy"])

    print_phase2_report(metrics, history, xgb_clf)

    print("\n[OK] Evaluation complete.")
    if metrics["accuracy"] < 0.82:
        print("[WARN] Accuracy < 82% — check phase2.md 'IF YOUR ACCURACY IS BELOW 82%' section.")


if __name__ == "__main__":
    main()
