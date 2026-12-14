"""Pydantic schemas for MaintAI FastAPI service."""

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    models_loaded: Dict[str, bool]
    dataset_counts: Dict[str, int]


class ForecastRequest(BaseModel):
    part_id: str = Field(..., description="Spare part identifier, e.g. SP-001")
    horizon: Literal[7, 14, 30] = Field(
        default=14, description="Forecast horizon in days (7, 14, or 30)"
    )


class DailyForecastPoint(BaseModel):
    date: str
    predicted_demand: float
    day_of_week: int
    production_activity: float


class ForecastResponse(BaseModel):
    part_id: str
    part_name: str
    category: str
    forecast_horizon: int
    predictions: List[DailyForecastPoint]
    total_predicted_demand: float
    average_daily_demand: float
    mae: float
    rmse: float
    baseline_mae: float
    baseline_rmse: float
    model_name: str
    historical_recent: List[Dict[str, object]] = Field(default_factory=list)


class AnomalyDetectionRequest(BaseModel):
    asset_id: str = Field(default="M-104", description="Industrial asset identifier")
    temperature: float = Field(..., ge=-50, le=500, description="Operating temperature (°C)")
    vibration: float = Field(..., ge=0, le=100, description="Vibration RMS (mm/s)")
    pressure: float = Field(..., ge=0, le=500, description="Operating pressure (bar)")
    operating_hours: float = Field(..., ge=0, description="Cumulative operating hours")
    historical_failure_frequency: float = Field(
        default=1.0, ge=0, le=50, description="Historical failures per year"
    )


class AnomalyDetectionResponse(BaseModel):
    asset_id: str
    is_anomaly: bool
    anomaly_score: float
    raw_decision_score: float
    status: Literal["Healthy", "Warning", "Critical"]
    detected_signals: List[str]
    normalization_method: str
    interpretation_note: str


class RequiredPartItem(BaseModel):
    part_id: str
    quantity: int


class WorkOrderStatusUpdate(BaseModel):
    status: Literal["Pending", "In Progress", "Scheduled", "Completed"]


class ScenarioSimulationRequest(BaseModel):
    lead_time_delta_days: int = Field(
        default=7, ge=-10, le=45, description="Change in supplier lead time (days)"
    )
    demand_increase_pct: float = Field(
        default=0.0, ge=-50.0, le=200.0, description="Percentage change in spare-part demand"
    )
    inventory_change_pct: float = Field(
        default=0.0, ge=-90.0, le=100.0, description="Percentage change in available inventory"
    )


class CopilotRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)


class CopilotResponse(BaseModel):
    question: str
    intent: str
    answer: str
    highlights: List[Dict[str, object]] = Field(default_factory=list)
    recommended_actions: List[str] = Field(default_factory=list)
    referenced_entities: Dict[str, List[str]] = Field(default_factory=dict)
