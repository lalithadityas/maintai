"""FastAPI entrypoint for MaintAI ML & Decision Support Service."""

from __future__ import annotations

from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as api_router
from app.data_generator import load_all_datasets
from app.models.anomaly_detector import AnomalyDetector
from app.models.demand_forecaster import DemandForecaster
from app.services.ai_assistant import DeterministicMaintAICopilot


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load or generate datasets, load/train ML models once at startup."""
    suppliers, spare_parts, assets, consumption_df, sensors_df, work_orders = load_all_datasets()

    demand_forecaster = DemandForecaster()
    demand_forecaster.load_or_train(consumption_df)

    anomaly_detector = AnomalyDetector()
    anomaly_detector.load_or_train(sensors_df)

    # Precompute 14-day ML demand projections and latest asset anomaly scores
    ml_demand_14d = demand_forecaster.batch_predict_average_daily(
        spare_parts=spare_parts,
        consumption_df=consumption_df,
        horizon=14,
    )
    anomaly_by_asset = anomaly_detector.score_latest_assets(sensors_df)

    app.state.suppliers = suppliers
    app.state.spare_parts = spare_parts
    app.state.assets = assets
    app.state.consumption_df = consumption_df
    app.state.sensors_df = sensors_df
    app.state.work_orders = work_orders
    app.state.demand_forecaster = demand_forecaster
    app.state.anomaly_detector = anomaly_detector
    app.state.ml_demand_14d = ml_demand_14d
    app.state.anomaly_by_asset = anomaly_by_asset
    app.state.copilot = DeterministicMaintAICopilot()

    yield


app = FastAPI(
    title="MaintAI API",
    description=(
        "AI-Based Spare Parts Demand Forecasting, Equipment Anomaly Detection, "
        "Inventory Intelligence, Maintenance Prioritization, and What-If Simulation API."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
extra_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=default_origins + extra_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/", tags=["Root"])
def root():
    return {
        "service": "MaintAI Backend",
        "docs": "/docs",
        "health": "/api/health",
    }
