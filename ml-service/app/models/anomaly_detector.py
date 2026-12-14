"""IsolationForest equipment anomaly detection model.

Trains primarily on normal operating observations using StandardScaler +
IsolationForest, persists the artifact with Joblib, normalizes raw decision
function scores onto a documented [0, 100] scale, and identifies abnormal
operating signals. Note: detects unusual operating conditions, not exact
remaining-useful-life or deterministic failure time.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import f1_score, precision_score, recall_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "anomaly_detector.joblib"

SENSOR_FEATURES = [
    "temperature",
    "vibration",
    "pressure",
    "operating_hours",
    "historical_failure_frequency",
]

NORMALIZATION_DOC = (
    "Min-max scaling of IsolationForest decision_function(X) anchored between "
    "the 95th percentile of healthy baseline scores (0) and the 1st percentile "
    "of anomalous calibration scores (100), clamped to [0, 100]."
)

INTERPRETATION_NOTE = (
    "IsolationForest identifies statistically unusual operating conditions relative "
    "to healthy machine baselines; it is an anomaly indicator, not an exact "
    "remaining-useful-life (RUL) or deterministic failure-time prediction."
)


class AnomalyDetector:
    """Equipment multivariate anomaly detector powered by IsolationForest."""

    def __init__(self) -> None:
        self.pipeline: Optional[Pipeline] = None
        self.feature_stats: Dict[str, Dict[str, float]] = {}
        self.score_ref_high: float = 0.15
        self.score_ref_low: float = -0.20
        self.metrics: Dict[str, object] = {}

    def train(self, sensors_df: pd.DataFrame) -> Dict[str, object]:
        """Train IsolationForest primarily on normal operating observations."""
        ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
        normal_df = sensors_df[sensors_df["is_injected_anomaly"] == 0].copy()

        # Baseline feature statistics on healthy observations for signal explanation
        self.feature_stats = {}
        for col in SENSOR_FEATURES:
            self.feature_stats[col] = {
                "mean": round(float(normal_df[col].mean()), 3),
                "std": round(float(max(normal_df[col].std(), 1e-4)), 3),
                "p95": round(float(normal_df[col].quantile(0.95)), 3),
            }

        self.pipeline = Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "iso_forest",
                    IsolationForest(
                        n_estimators=160,
                        contamination=0.04,
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        )
        self.pipeline.fit(normal_df[SENSOR_FEATURES])

        # Calibrate normalization bounds from normal + injected observations
        normal_raw = self.pipeline.decision_function(normal_df[SENSOR_FEATURES])
        all_raw = self.pipeline.decision_function(sensors_df[SENSOR_FEATURES])
        self.score_ref_high = float(np.percentile(normal_raw, 95))
        self.score_ref_low = float(min(np.percentile(all_raw, 1), -0.15))

        # Evaluate against injected abnormal labels
        preds = self.pipeline.predict(sensors_df[SENSOR_FEATURES])
        y_pred_anom = (preds == -1).astype(int)
        y_true_anom = sensors_df["is_injected_anomaly"].astype(int).values

        injected_mask = y_true_anom == 1
        normal_mask = y_true_anom == 0
        detection_rate = float(y_pred_anom[injected_mask].mean()) if injected_mask.any() else 0.0
        false_pos_rate = float(y_pred_anom[normal_mask].mean()) if normal_mask.any() else 0.0

        self.metrics = {
            "model_name": "IsolationForest",
            "training_normal_observations": int(len(normal_df)),
            "total_observations_evaluated": int(len(sensors_df)),
            "injected_anomalies_count": int(injected_mask.sum()),
            "precision": round(float(precision_score(y_true_anom, y_pred_anom, zero_division=0)), 4),
            "recall": round(float(recall_score(y_true_anom, y_pred_anom, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_true_anom, y_pred_anom, zero_division=0)), 4),
            "injected_detection_rate": round(detection_rate, 4),
            "normal_false_positive_rate": round(false_pos_rate, 4),
            "normalization_method": NORMALIZATION_DOC,
        }

        self.save()
        return self.metrics

    def save(self) -> Path:
        ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
        bundle = {
            "pipeline": self.pipeline,
            "feature_stats": self.feature_stats,
            "score_ref_high": self.score_ref_high,
            "score_ref_low": self.score_ref_low,
            "metrics": self.metrics,
        }
        joblib.dump(bundle, MODEL_PATH)
        return MODEL_PATH

    def load_or_train(self, sensors_df: pd.DataFrame) -> Dict[str, object]:
        if MODEL_PATH.exists():
            bundle = joblib.load(MODEL_PATH)
            self.pipeline = bundle["pipeline"]
            self.feature_stats = bundle["feature_stats"]
            self.score_ref_high = bundle["score_ref_high"]
            self.score_ref_low = bundle["score_ref_low"]
            self.metrics = bundle["metrics"]
            return self.metrics
        return self.train(sensors_df)

    def _normalize_score(self, raw_score: float) -> float:
        denom = max(self.score_ref_high - self.score_ref_low, 1e-6)
        scaled = ((self.score_ref_high - raw_score) / denom) * 100.0
        return round(float(np.clip(scaled, 0.0, 100.0)), 1)

    def _detect_signals(self, obs: Dict[str, float]) -> List[str]:
        signals: List[str] = []
        vib_stats = self.feature_stats.get("vibration", {"mean": 2.1, "std": 0.5})
        temp_stats = self.feature_stats.get("temperature", {"mean": 63.0, "std": 3.5})
        pres_stats = self.feature_stats.get("pressure", {"mean": 6.2, "std": 0.6})
        hrs_stats = self.feature_stats.get("operating_hours", {"mean": 9000.0, "std": 4000.0})
        fail_stats = self.feature_stats.get("historical_failure_frequency", {"mean": 2.2, "std": 1.2})

        if obs["vibration"] > max(4.5, vib_stats["mean"] + 2.5 * vib_stats["std"]):
            signals.append("High vibration")
        if obs["temperature"] > max(78.0, temp_stats["mean"] + 2.5 * temp_stats["std"]):
            signals.append("Abnormal temperature")
        if obs["pressure"] > max(8.5, pres_stats["mean"] + 2.5 * pres_stats["std"]):
            signals.append("Elevated pressure")
        if obs["pressure"] < max(2.5, pres_stats["mean"] - 2.5 * pres_stats["std"]):
            signals.append("Low operating pressure")
        if obs["operating_hours"] > hrs_stats["mean"] + 1.4 * hrs_stats["std"]:
            signals.append("High cumulative runtime")
        if obs["historical_failure_frequency"] > fail_stats["mean"] + 1.5 * fail_stats["std"]:
            signals.append("Elevated historical failure frequency")
        return signals

    def predict_one(self, asset_id: str, observation: Dict[str, float]) -> Dict[str, object]:
        """Predict anomaly status and normalized score for a single sensor reading."""
        if self.pipeline is None:
            raise RuntimeError("AnomalyDetector model is not loaded.")

        X = pd.DataFrame([{col: float(observation[col]) for col in SENSOR_FEATURES}])
        raw_score = float(self.pipeline.decision_function(X)[0])
        pred_label = int(self.pipeline.predict(X)[0])
        norm_score = self._normalize_score(raw_score)
        is_anomaly = pred_label == -1
        signals = self._detect_signals(observation)

        if is_anomaly and (norm_score >= 70.0 or len(signals) >= 2):
            status = "Critical"
        elif is_anomaly or norm_score >= 52.0:
            status = "Warning"
        else:
            status = "Healthy"

        return {
            "asset_id": asset_id,
            "is_anomaly": bool(is_anomaly),
            "anomaly_score": norm_score,
            "raw_decision_score": round(raw_score, 4),
            "status": status,
            "detected_signals": signals if signals else (["Multivariate sensor drift"] if is_anomaly else []),
            "normalization_method": NORMALIZATION_DOC,
            "interpretation_note": INTERPRETATION_NOTE,
        }

    def score_latest_assets(self, sensors_df: pd.DataFrame) -> Dict[str, Dict[str, object]]:
        """Score the most recent sensor observation for every asset."""
        latest_df = sensors_df.sort_values("timestamp").groupby("asset_id").tail(1)
        results: Dict[str, Dict[str, object]] = {}
        for _, row in latest_df.iterrows():
            aid = str(row["asset_id"])
            obs = {col: float(row[col]) for col in SENSOR_FEATURES}
            res = self.predict_one(aid, obs)
            res["latest_readings"] = {
                "timestamp": str(row["timestamp"]),
                "temperature": obs["temperature"],
                "vibration": obs["vibration"],
                "pressure": obs["pressure"],
                "operating_hours": obs["operating_hours"],
                "historical_failure_frequency": obs["historical_failure_frequency"],
            }
            results[aid] = res
        return results
