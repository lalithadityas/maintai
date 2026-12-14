"""RandomForestRegressor spare-parts demand forecasting model.

Uses chronological train/test separation (no future leakage), engineered
time-series lag and rolling features, Joblib persistence, moving-average
baseline evaluation, and vectorized recursive multi-step forecasting.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

from app.data_generator import CATEGORIES

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "demand_forecaster.joblib"

FEATURE_COLS = [
    "lag_1",
    "lag_7",
    "lag_14",
    "rolling_mean_7",
    "rolling_mean_14",
    "day_of_week",
    "production_activity",
    "category_code",
    "part_train_mean",
]


class DemandForecaster:
    """Global RandomForestRegressor forecaster for industrial spare parts."""

    def __init__(self) -> None:
        self.model: Optional[RandomForestRegressor] = None
        self.metrics: Dict[str, object] = {}
        self.part_metrics: Dict[str, Dict[str, float]] = {}
        self.part_train_means: Dict[str, float] = {}
        self.category_to_code: Dict[str, int] = {c: idx for idx, c in enumerate(CATEGORIES)}

    def _engineer_features(
        self, df: pd.DataFrame, part_train_means: Dict[str, float]
    ) -> pd.DataFrame:
        work = df.sort_values(["part_id", "date"]).copy()
        grouped = work.groupby("part_id")["consumption"]
        work["lag_1"] = grouped.shift(1)
        work["lag_7"] = grouped.shift(7)
        work["lag_14"] = grouped.shift(14)
        work["rolling_mean_7"] = grouped.shift(1).rolling(7).mean().reset_index(level=0, drop=True)
        work["rolling_mean_14"] = grouped.shift(1).rolling(14).mean().reset_index(level=0, drop=True)
        work["category_code"] = work["category"].map(self.category_to_code).fillna(0).astype(int)
        work["part_train_mean"] = work["part_id"].map(part_train_means).fillna(1.0)
        return work.dropna(subset=FEATURE_COLS).copy()

    def train(self, consumption_df: pd.DataFrame) -> Dict[str, object]:
        """Train RandomForestRegressor with strict chronological train/test split."""
        ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
        df = consumption_df.copy()
        df["date_dt"] = pd.to_datetime(df["date"])
        unique_dates = np.sort(df["date_dt"].unique())
        split_idx = int(len(unique_dates) * 0.80)
        split_date = unique_dates[split_idx]

        # Compute per-part mean strictly on training period to avoid target leakage
        train_raw = df[df["date_dt"] < split_date]
        self.part_train_means = (
            train_raw.groupby("part_id")["consumption"].mean().to_dict()
        )

        featured = self._engineer_features(df, self.part_train_means)
        train_df = featured[featured["date_dt"] < split_date]
        test_df = featured[featured["date_dt"] >= split_date]

        X_train = train_df[FEATURE_COLS]
        y_train = train_df["consumption"].values
        X_test = test_df[FEATURE_COLS]
        y_test = test_df["consumption"].values

        self.model = RandomForestRegressor(
            n_estimators=120,
            max_depth=12,
            min_samples_leaf=3,
            random_state=42,
            n_jobs=-1,
        )
        self.model.fit(X_train, y_train)

        y_pred = np.clip(self.model.predict(X_test), 0.0, None)
        baseline_pred = np.clip(test_df["rolling_mean_7"].values, 0.0, None)

        overall_mae = round(float(mean_absolute_error(y_test, y_pred)), 4)
        overall_rmse = round(float(root_mean_squared_error(y_test, y_pred)), 4)
        baseline_mae = round(float(mean_absolute_error(y_test, baseline_pred)), 4)
        baseline_rmse = round(float(root_mean_squared_error(y_test, baseline_pred)), 4)

        # Per-part test evaluation
        test_eval = test_df[["part_id", "consumption", "rolling_mean_7"]].copy()
        test_eval["y_pred"] = y_pred
        self.part_metrics = {}
        for pid, grp in test_eval.groupby("part_id"):
            p_mae = round(float(mean_absolute_error(grp["consumption"], grp["y_pred"])), 4)
            p_rmse = round(float(root_mean_squared_error(grp["consumption"], grp["y_pred"])), 4)
            p_b_mae = round(float(mean_absolute_error(grp["consumption"], grp["rolling_mean_7"])), 4)
            p_b_rmse = round(float(root_mean_squared_error(grp["consumption"], grp["rolling_mean_7"])), 4)
            self.part_metrics[str(pid)] = {
                "mae": p_mae,
                "rmse": p_rmse,
                "baseline_mae": p_b_mae,
                "baseline_rmse": p_b_rmse,
            }

        importances = {
            col: round(float(imp), 4)
            for col, imp in zip(FEATURE_COLS, self.model.feature_importances_)
        }

        self.metrics = {
            "model_name": "RandomForestRegressor",
            "train_rows": int(len(train_df)),
            "test_rows": int(len(test_df)),
            "split_date": pd.Timestamp(split_date).strftime("%Y-%m-%d"),
            "mae": overall_mae,
            "rmse": overall_rmse,
            "baseline_model": "7-Day Moving Average",
            "baseline_mae": baseline_mae,
            "baseline_rmse": baseline_rmse,
            "mae_improvement_pct": round(
                ((baseline_mae - overall_mae) / max(baseline_mae, 1e-6)) * 100.0, 2
            ),
            "feature_importances": importances,
        }

        self.save()
        return self.metrics

    def save(self) -> Path:
        ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
        bundle = {
            "model": self.model,
            "metrics": self.metrics,
            "part_metrics": self.part_metrics,
            "part_train_means": self.part_train_means,
            "category_to_code": self.category_to_code,
        }
        joblib.dump(bundle, MODEL_PATH)
        return MODEL_PATH

    def load_or_train(self, consumption_df: pd.DataFrame) -> Dict[str, object]:
        if MODEL_PATH.exists():
            bundle = joblib.load(MODEL_PATH)
            self.model = bundle["model"]
            self.metrics = bundle["metrics"]
            self.part_metrics = bundle["part_metrics"]
            self.part_train_means = bundle["part_train_means"]
            self.category_to_code = bundle["category_to_code"]
            return self.metrics
        return self.train(consumption_df)

    @staticmethod
    def _project_activity(day_index_from_start: int, day_of_week: int) -> float:
        seasonal_wave = 0.14 * np.sin(2 * np.pi * day_index_from_start / 90.0) + 0.08 * np.cos(
            2 * np.pi * day_index_from_start / 30.0
        )
        plant_trend = 0.08 * (day_index_from_start / 365.0)
        weekend_factor = 0.72 if day_of_week >= 5 else 1.06
        return round(float(np.clip(1.0 + seasonal_wave + plant_trend, 0.68, 1.38) * weekend_factor), 3)

    def predict_part(
        self,
        part: Dict,
        consumption_df: pd.DataFrame,
        horizon: int = 14,
    ) -> Dict[str, object]:
        """Recursive multi-step demand forecast for a single spare part."""
        if self.model is None:
            raise RuntimeError("DemandForecaster model is not loaded.")

        pid = part["part_id"]
        part_hist = consumption_df[consumption_df["part_id"] == pid].sort_values("date")
        if len(part_hist) < 14:
            raise ValueError(f"Insufficient history for part {pid} (need >= 14 days)")

        recent_tail = part_hist.tail(21)
        history_vals = [float(x) for x in part_hist["consumption"].tail(21).tolist()]
        last_date = datetime.strptime(str(part_hist["date"].iloc[-1]), "%Y-%m-%d")
        base_day_index = int(len(part_hist))
        cat_code = self.category_to_code.get(part["category"], 0)
        train_mean = self.part_train_means.get(pid, float(np.mean(history_vals)))

        predictions: List[Dict[str, object]] = []
        for step in range(1, horizon + 1):
            next_dt = last_date + timedelta(days=step)
            dow = next_dt.weekday()
            act = self._project_activity(base_day_index + step, dow)
            row_df = pd.DataFrame(
                [
                    {
                        "lag_1": history_vals[-1],
                        "lag_7": history_vals[-7],
                        "lag_14": history_vals[-14],
                        "rolling_mean_7": float(np.mean(history_vals[-7:])),
                        "rolling_mean_14": float(np.mean(history_vals[-14:])),
                        "day_of_week": dow,
                        "production_activity": act,
                        "category_code": cat_code,
                        "part_train_mean": train_mean,
                    }
                ]
            )
            pred_qty = round(float(max(0.0, self.model.predict(row_df)[0])), 2)
            history_vals.append(pred_qty)
            predictions.append(
                {
                    "date": next_dt.strftime("%Y-%m-%d"),
                    "predicted_demand": pred_qty,
                    "day_of_week": dow,
                    "production_activity": act,
                }
            )

        total_demand = round(float(sum(p["predicted_demand"] for p in predictions)), 2)
        avg_daily = round(total_demand / max(horizon, 1), 3)
        p_metrics = self.part_metrics.get(
            pid,
            {
                "mae": self.metrics.get("mae", 0.0),
                "rmse": self.metrics.get("rmse", 0.0),
                "baseline_mae": self.metrics.get("baseline_mae", 0.0),
                "baseline_rmse": self.metrics.get("baseline_rmse", 0.0),
            },
        )

        historical_recent = [
            {
                "date": str(r["date"]),
                "consumption": float(r["consumption"]),
                "production_activity": float(r["production_activity"]),
            }
            for _, r in recent_tail.iterrows()
        ]

        return {
            "part_id": pid,
            "part_name": part["name"],
            "category": part["category"],
            "forecast_horizon": horizon,
            "predictions": predictions,
            "total_predicted_demand": total_demand,
            "average_daily_demand": avg_daily,
            "mae": p_metrics["mae"],
            "rmse": p_metrics["rmse"],
            "baseline_mae": p_metrics["baseline_mae"],
            "baseline_rmse": p_metrics["baseline_rmse"],
            "model_name": "RandomForestRegressor",
            "historical_recent": historical_recent,
        }

    def batch_predict_average_daily(
        self, spare_parts: List[Dict], consumption_df: pd.DataFrame, horizon: int = 14
    ) -> Dict[str, Dict[str, float]]:
        """Vectorized recursive multi-step prediction across all spare parts."""
        if self.model is None:
            raise RuntimeError("DemandForecaster model is not loaded.")

        sorted_df = consumption_df.sort_values(["part_id", "date"])
        grouped = {pid: grp["consumption"].tail(14).tolist() for pid, grp in sorted_df.groupby("part_id")}
        last_date_str = str(sorted_df["date"].max())
        last_date = datetime.strptime(last_date_str, "%Y-%m-%d")
        sample_len = int(sorted_df.groupby("part_id").size().iloc[0])

        part_ids = [p["part_id"] for p in spare_parts]
        buffers = {pid: [float(v) for v in grouped[pid]] for pid in part_ids}
        totals = {pid: 0.0 for pid in part_ids}
        cat_codes = [self.category_to_code.get(p["category"], 0) for p in spare_parts]
        train_means = [
            self.part_train_means.get(p["part_id"], float(np.mean(buffers[p["part_id"]])))
            for p in spare_parts
        ]

        for step in range(1, horizon + 1):
            next_dt = last_date + timedelta(days=step)
            dow = next_dt.weekday()
            act = self._project_activity(sample_len + step, dow)
            batch_rows = []
            for idx, pid in enumerate(part_ids):
                buf = buffers[pid]
                batch_rows.append(
                    {
                        "lag_1": buf[-1],
                        "lag_7": buf[-7],
                        "lag_14": buf[-14],
                        "rolling_mean_7": float(np.mean(buf[-7:])),
                        "rolling_mean_14": float(np.mean(buf[-14:])),
                        "day_of_week": dow,
                        "production_activity": act,
                        "category_code": cat_codes[idx],
                        "part_train_mean": train_means[idx],
                    }
                )
            preds = np.clip(self.model.predict(pd.DataFrame(batch_rows)), 0.0, None)
            for idx, pid in enumerate(part_ids):
                val = round(float(preds[idx]), 2)
                buffers[pid].append(val)
                totals[pid] += val

        return {
            pid: {
                "total_predicted_demand": round(totals[pid], 2),
                "average_daily_demand": round(totals[pid] / max(horizon, 1), 3),
            }
            for pid in part_ids
        }
