"""FastAPI routes for MaintAI backend."""

from __future__ import annotations

from pathlib import PurePosixPath
from typing import Dict, List, Optional
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile

from app.data_generator import CATEGORIES, save_work_orders
from app.schemas import (
    AnomalyDetectionRequest,
    AnomalyDetectionResponse,
    CopilotResponse,
    ForecastRequest,
    ForecastResponse,
    HealthResponse,
    ScenarioSimulationRequest,
    WorkOrderStatusUpdate,
)
from app.services.inventory_engine import evaluate_inventory
from app.services.maintenance_engine import evaluate_maintenance
from app.services.scenario_engine import run_simulation
from app.services.attachment_processing import (
    MAX_ATTACHMENT_BYTES,
    MAX_ATTACHMENT_COUNT,
    MAX_EXTRACTED_CHARACTERS,
    MAX_TOTAL_ATTACHMENT_BYTES,
    AttachmentProcessingError,
    analyze_attachment_text,
    extract_attachment_text,
)

router = APIRouter(prefix="/api", tags=["MaintAI"])


def _get_state_eval(request: Request) -> Dict[str, object]:
    """Compute live inventory and maintenance evaluations from app state."""
    st = request.app.state
    inv_eval = evaluate_inventory(
        spare_parts=st.spare_parts,
        suppliers=st.suppliers,
        ml_demand_by_part=st.ml_demand_14d,
    )
    maint_eval = evaluate_maintenance(
        assets=st.assets,
        work_orders=st.work_orders,
        anomaly_by_asset=st.anomaly_by_asset,
        inventory_items=inv_eval["items"],
    )
    return {
        "inv_eval": inv_eval,
        "maint_eval": maint_eval,
        "spare_parts": st.spare_parts,
        "suppliers": st.suppliers,
        "assets": st.assets,
        "work_orders": st.work_orders,
        "ml_demand_by_part": st.ml_demand_14d,
        "anomaly_by_asset": st.anomaly_by_asset,
    }


@router.get("/health", response_model=HealthResponse, summary="Service health and loaded artifacts")
def health(request: Request) -> HealthResponse:
    st = request.app.state
    return HealthResponse(
        status="ok",
        service="MaintAI ML & Decision Service",
        version="1.0.0",
        models_loaded={
            "demand_forecaster": st.demand_forecaster.model is not None,
            "anomaly_detector": st.anomaly_detector.pipeline is not None,
        },
        dataset_counts={
            "suppliers": len(st.suppliers),
            "spare_parts": len(st.spare_parts),
            "assets": len(st.assets),
            "consumption_records": int(len(st.consumption_df)),
            "sensor_observations": int(len(st.sensors_df)),
            "work_orders": len(st.work_orders),
        },
    )


@router.get("/dashboard", summary="Command Center overview KPIs, charts, and priority alerts")
def get_dashboard(request: Request) -> Dict[str, object]:
    st = request.app.state
    ctx = _get_state_eval(request)
    inv_eval = ctx["inv_eval"]
    maint_eval = ctx["maint_eval"]

    # Build 14-day demand forecast chart for SP-001 + aggregate top 10 critical parts
    sp001 = next(p for p in st.spare_parts if p["part_id"] == "SP-001")
    sp001_forecast = st.demand_forecaster.predict_part(sp001, st.consumption_df, horizon=14)

    top_critical_parts = inv_eval["items"][:5]
    category_breakdown: Dict[str, Dict[str, float]] = {}
    for item in inv_eval["items"]:
        cat = item["category"]
        if cat not in category_breakdown:
            category_breakdown[cat] = {"category": cat, "count": 0, "shortages": 0, "reorder_units": 0}
        category_breakdown[cat]["count"] += 1
        if item["classification"] in ("Critical shortage", "Low stock"):
            category_breakdown[cat]["shortages"] += 1
        category_breakdown[cat]["reorder_units"] += item["recommended_order_qty"]

    # Critical alerts combining equipment anomalies + blocking shortages
    alerts = []
    for asset in maint_eval["assets"]:
        if asset["health_status"] in ("Critical", "Warning"):
            alerts.append(
                {
                    "id": f"ALT-{asset['asset_id']}",
                    "severity": asset["health_status"],
                    "type": "Equipment Anomaly",
                    "entity_id": asset["asset_id"],
                    "title": f"{asset['asset_id']} ({asset['name']}) — Anomaly Score {asset['anomaly_score']}/100",
                    "detail": ", ".join(asset["detected_signals"]) or "Multivariate deviation detected",
                }
            )
    for part in inv_eval["items"]:
        if part["classification"] == "Critical shortage":
            alerts.append(
                {
                    "id": f"ALT-{part['part_id']}",
                    "severity": "Critical",
                    "type": "Spare Shortage",
                    "entity_id": part["part_id"],
                    "title": f"{part['part_id']} ({part['name']}) — {part['available_stock']} avail / Order {part['recommended_order_qty']}",
                    "detail": f"Lead time {part['lead_time_days']}d ({part['supplier_name']}); Reorder Point {part['reorder_point']}",
                }
            )

    return {
        "kpis": {
            "total_spare_parts": inv_eval["summary"]["total_parts"],
            "critical_shortages": inv_eval["summary"]["critical_shortages"],
            "low_stock_parts": inv_eval["summary"]["low_stock"],
            "at_risk_equipment": maint_eval["summary"]["at_risk_equipment"],
            "critical_equipment": maint_eval["summary"]["critical_equipment"],
            "pending_maintenance_jobs": maint_eval["summary"]["pending_maintenance_jobs"],
            "blocked_by_parts": maint_eval["summary"]["blocked_by_parts"],
            "inventory_value": inv_eval["summary"]["total_inventory_value"],
            "recommended_order_units": inv_eval["summary"]["total_recommended_order_units"],
            "recommended_order_cost": inv_eval["summary"]["total_recommended_order_cost"],
        },
        "featured_forecast": sp001_forecast,
        "category_breakdown": list(category_breakdown.values()),
        "equipment_overview": maint_eval["assets"][:8],
        "maintenance_priority_queue": [
            wo for wo in maint_eval["work_orders"] if wo["status"] != "Completed"
        ][:8],
        "critical_parts_watchlist": top_critical_parts,
        "alerts": alerts[:10],
        "model_metrics": {
            "demand_forecaster": st.demand_forecaster.metrics,
            "anomaly_detector": st.anomaly_detector.metrics,
        },
    }


@router.get("/inventory", summary="Full spare-parts inventory with ML demand & reorder intelligence")
def get_inventory(
    request: Request,
    category: Optional[str] = None,
    classification: Optional[str] = None,
    search: Optional[str] = None,
) -> Dict[str, object]:
    ctx = _get_state_eval(request)
    inv_eval = ctx["inv_eval"]
    items = inv_eval["items"]

    if category and category != "All":
        items = [i for i in items if i["category"] == category]
    if classification and classification != "All":
        items = [i for i in items if i["classification"] == classification]
    if search:
        q = search.strip().lower()
        items = [
            i
            for i in items
            if q in i["part_id"].lower()
            or q in i["name"].lower()
            or q in i["sku"].lower()
            or q in i["supplier_name"].lower()
        ]

    return {
        "summary": inv_eval["summary"],
        "categories": CATEGORIES,
        "total_filtered": len(items),
        "items": items,
        "suppliers": request.app.state.suppliers,
    }


@router.get("/inventory/recommendations", summary="Actionable spare-part reorder recommendations")
def get_inventory_recommendations(request: Request, only_reorder: bool = True) -> Dict[str, object]:
    ctx = _get_state_eval(request)
    inv_eval = ctx["inv_eval"]
    items = inv_eval["items"]
    if only_reorder:
        items = [i for i in items if i["recommended_order_qty"] > 0]
    return {
        "summary": inv_eval["summary"],
        "count": len(items),
        "recommendations": items,
    }


@router.get("/assets", summary="Monitored industrial assets with IsolationForest anomaly status")
def get_assets(request: Request) -> Dict[str, object]:
    ctx = _get_state_eval(request)
    maint_eval = ctx["maint_eval"]
    return {
        "summary": {
            "total_assets": maint_eval["summary"]["total_assets"],
            "at_risk_equipment": maint_eval["summary"]["at_risk_equipment"],
            "critical_equipment": maint_eval["summary"]["critical_equipment"],
            "warning_equipment": maint_eval["summary"]["warning_equipment"],
        },
        "assets": maint_eval["assets"],
    }


@router.get("/assets/{asset_id}/history", summary="Recent sensor observation history for a machine")
def get_asset_sensor_history(asset_id: str, request: Request) -> Dict[str, object]:
    st = request.app.state
    aid = asset_id.upper()
    asset = next((a for a in st.assets if a["asset_id"] == aid), None)
    if not asset:
        raise HTTPException(status_code=404, detail=f"Asset {asset_id} not found")

    hist = st.sensors_df[st.sensors_df["asset_id"] == aid].sort_values("timestamp").tail(30)
    observations = [
        {
            "timestamp": str(r["timestamp"]),
            "temperature": float(r["temperature"]),
            "vibration": float(r["vibration"]),
            "pressure": float(r["pressure"]),
            "operating_hours": float(r["operating_hours"]),
        }
        for _, r in hist.iterrows()
    ]
    return {
        "asset_id": aid,
        "name": asset["name"],
        "line": asset["line"],
        "observations": observations,
    }


@router.get("/alerts", summary="All active plant alerts across equipment anomalies, spare shortages, and blocked work orders")
def get_alerts(
    request: Request,
    severity: Optional[str] = None,
    alert_type: Optional[str] = None,
) -> Dict[str, object]:
    ctx = _get_state_eval(request)
    inv_eval = ctx["inv_eval"]
    maint_eval = ctx["maint_eval"]

    alerts: List[Dict[str, object]] = []

    for asset in maint_eval["assets"]:
        if asset["health_status"] in ("Critical", "Warning"):
            sigs = ", ".join(asset["detected_signals"]) or "Multivariate sensor deviation"
            alerts.append(
                {
                    "id": f"ALT-ASSET-{asset['asset_id']}",
                    "severity": asset["health_status"],
                    "type": "Equipment Anomaly",
                    "entity_id": asset["asset_id"],
                    "entity_type": "asset",
                    "title": f"{asset['asset_id']} ({asset['name']}) — Anomaly Score {asset['anomaly_score']}/100",
                    "detail": f"{asset['line']} | Signals: {sigs}",
                    "metric": f"Risk {asset['risk_score']}/100",
                    "recommended_action": f"Inspect {asset['asset_id']} telemetry and stage primary spare {asset['primary_part_id']}.",
                    "target_route": "/machines",
                }
            )

    for wo in maint_eval["work_orders"]:
        if wo["status"] != "Completed" and wo["parts_availability"] == "Shortage - Blocking":
            alerts.append(
                {
                    "id": f"ALT-WO-{wo['work_order_id']}",
                    "severity": "Critical" if wo["priority_classification"] == "Critical" else "Warning",
                    "type": "Blocked Work Order",
                    "entity_id": wo["work_order_id"],
                    "entity_type": "work_order",
                    "title": f"{wo['work_order_id']} on {wo['asset_id']} — Blocked by Spare Shortage",
                    "detail": wo["reason_for_prioritization"],
                    "metric": f"Priority {wo['priority_score']}/100",
                    "recommended_action": wo["recommended_action"],
                    "target_route": "/maintenance",
                }
            )

    for part in inv_eval["items"]:
        if part["classification"] in ("Critical shortage", "Low stock"):
            sev = "Critical" if part["classification"] == "Critical shortage" else "Warning"
            alerts.append(
                {
                    "id": f"ALT-PART-{part['part_id']}",
                    "severity": sev,
                    "type": "Spare Shortage",
                    "entity_id": part["part_id"],
                    "entity_type": "part",
                    "title": f"{part['part_id']} ({part['name']}) — {part['classification']}",
                    "detail": (
                        f"{part['available_stock']} available ({part['on_order']} on order) vs ROP {part['reorder_point']} | "
                        f"{part['lead_time_days']}d lead time ({part['supplier_name']})"
                    ),
                    "metric": f"Order {part['recommended_order_qty']} units",
                    "recommended_action": f"Release purchase order for {part['recommended_order_qty']} units (${part['estimated_order_cost']:,.2f}).",
                    "target_route": "/inventory",
                }
            )

    sev_order = {"Critical": 0, "Warning": 1}
    alerts.sort(key=lambda a: (sev_order.get(a["severity"], 2), a["type"], a["entity_id"]))

    summary = {
        "total_alerts": len(alerts),
        "critical": sum(1 for a in alerts if a["severity"] == "Critical"),
        "warning": sum(1 for a in alerts if a["severity"] == "Warning"),
        "equipment_anomalies": sum(1 for a in alerts if a["type"] == "Equipment Anomaly"),
        "spare_shortages": sum(1 for a in alerts if a["type"] == "Spare Shortage"),
        "blocked_work_orders": sum(1 for a in alerts if a["type"] == "Blocked Work Order"),
    }

    filtered = alerts
    if severity and severity != "All":
        filtered = [a for a in filtered if a["severity"] == severity]
    if alert_type and alert_type != "All":
        filtered = [a for a in filtered if a["type"] == alert_type]

    return {
        "summary": summary,
        "total_filtered": len(filtered),
        "alerts": filtered,
    }


@router.get("/maintenance", summary="Equipment health and prioritized maintenance work orders")
def get_maintenance(request: Request) -> Dict[str, object]:
    ctx = _get_state_eval(request)
    return ctx["maint_eval"]


@router.get("/maintenance/priorities", summary="Ranked maintenance work-order priorities")
def get_maintenance_priorities(request: Request) -> Dict[str, object]:
    ctx = _get_state_eval(request)
    maint_eval = ctx["maint_eval"]
    return {
        "summary": maint_eval["summary"],
        "weights": maint_eval["weights"],
        "weights_note": maint_eval["weights_note"],
        "priorities": maint_eval["work_orders"],
    }


@router.patch("/maintenance/{work_order_id}/status", summary="Update maintenance work-order status")
def update_work_order_status(
    work_order_id: str, payload: WorkOrderStatusUpdate, request: Request
) -> Dict[str, object]:
    st = request.app.state
    target = next(
        (w for w in st.work_orders if w["work_order_id"].upper() == work_order_id.upper()),
        None,
    )
    if not target:
        raise HTTPException(status_code=404, detail=f"Work order {work_order_id} not found")

    target["status"] = payload.status
    save_work_orders(st.work_orders)

    ctx = _get_state_eval(request)
    updated_wo = next(
        w for w in ctx["maint_eval"]["work_orders"] if w["work_order_id"] == target["work_order_id"]
    )
    return {
        "message": f"Work order {target['work_order_id']} status updated to {payload.status}",
        "work_order": updated_wo,
        "summary": ctx["maint_eval"]["summary"],
    }


@router.get("/models/metrics", summary="Evaluation metrics for RandomForestRegressor and IsolationForest")
def get_model_metrics(request: Request) -> Dict[str, object]:
    st = request.app.state
    return {
        "demand_forecaster": st.demand_forecaster.metrics,
        "anomaly_detector": st.anomaly_detector.metrics,
        "artifacts": {
            "demand_forecaster": "ml-service/artifacts/demand_forecaster.joblib",
            "anomaly_detector": "ml-service/artifacts/anomaly_detector.joblib",
        },
    }


@router.post("/forecast", response_model=ForecastResponse, summary="Generate multi-step ML demand forecast")
def forecast_part_demand(payload: ForecastRequest, request: Request) -> ForecastResponse:
    st = request.app.state
    part = next(
        (p for p in st.spare_parts if p["part_id"].upper() == payload.part_id.upper()),
        None,
    )
    if not part:
        raise HTTPException(status_code=404, detail=f"Spare part {payload.part_id} not found")

    result = st.demand_forecaster.predict_part(
        part=part,
        consumption_df=st.consumption_df,
        horizon=payload.horizon,
    )
    return ForecastResponse(**result)


@router.post(
    "/anomaly-detection",
    response_model=AnomalyDetectionResponse,
    summary="Run IsolationForest anomaly detection on sensor readings",
)
def detect_anomaly(payload: AnomalyDetectionRequest, request: Request) -> AnomalyDetectionResponse:
    st = request.app.state
    result = st.anomaly_detector.predict_one(
        asset_id=payload.asset_id,
        observation={
            "temperature": payload.temperature,
            "vibration": payload.vibration,
            "pressure": payload.pressure,
            "operating_hours": payload.operating_hours,
            "historical_failure_frequency": payload.historical_failure_frequency,
        },
    )
    return AnomalyDetectionResponse(**result)


@router.post("/simulate", summary="Run live What-If scenario simulation across decision engines")
def simulate_scenario(payload: ScenarioSimulationRequest, request: Request) -> Dict[str, object]:
    st = request.app.state
    return run_simulation(
        spare_parts=st.spare_parts,
        suppliers=st.suppliers,
        assets=st.assets,
        work_orders=st.work_orders,
        ml_demand_by_part=st.ml_demand_14d,
        anomaly_by_asset=st.anomaly_by_asset,
        lead_time_delta_days=payload.lead_time_delta_days,
        demand_increase_pct=payload.demand_increase_pct,
        inventory_change_pct=payload.inventory_change_pct,
    )


@router.post("/copilot", response_model=CopilotResponse, summary="Ask the context-aware Python AI Copilot")
async def ask_copilot(
    request: Request,
    question: str = Form(..., min_length=1, max_length=1000),
    files: Optional[List[UploadFile]] = File(default=None),
) -> CopilotResponse:
    question = question.strip()
    if not question:
        raise HTTPException(status_code=422, detail="Question cannot be blank.")

    attachments = []
    total_bytes = 0
    total_extracted_characters = 0
    for uploaded_file in files or []:
        if len(attachments) >= MAX_ATTACHMENT_COUNT:
            raise HTTPException(
                status_code=413,
                detail=f"A maximum of {MAX_ATTACHMENT_COUNT} files can be attached.",
            )
        content = await uploaded_file.read(MAX_ATTACHMENT_BYTES + 1)
        if len(content) > MAX_ATTACHMENT_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"{uploaded_file.filename or 'Attachment'} exceeds the 5 MB per-file limit.",
            )
        total_bytes += len(content)
        if total_bytes > MAX_TOTAL_ATTACHMENT_BYTES:
            raise HTTPException(status_code=413, detail="Attachments exceed the 10 MB combined limit.")

        filename = PurePosixPath((uploaded_file.filename or "attachment").replace("\\", "/")).name
        try:
            extracted_text = extract_attachment_text(filename, content)
        except AttachmentProcessingError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
        total_extracted_characters += len(extracted_text)
        if total_extracted_characters > MAX_EXTRACTED_CHARACTERS:
            raise HTTPException(
                status_code=413,
                detail=f"Extracted attachment text exceeds the {MAX_EXTRACTED_CHARACTERS}-character limit.",
            )
        attachments.append({"filename": filename, "text": extracted_text})

    st = request.app.state
    if attachments:
        return CopilotResponse(
            question=question,
            intent="attachment_keyword_search",
            answer=analyze_attachment_text(question, attachments),
        )

    ctx = _get_state_eval(request)
    copilot_context = {
        "inventory_eval": ctx["inv_eval"],
        "maintenance_eval": ctx["maint_eval"],
        "spare_parts": st.spare_parts,
        "suppliers": st.suppliers,
        "assets": st.assets,
        "work_orders": st.work_orders,
        "ml_demand_by_part": st.ml_demand_14d,
        "anomaly_by_asset": st.anomaly_by_asset,
        "demand_forecaster": st.demand_forecaster,
        "consumption_df": st.consumption_df,
        "model_metrics": {
            "demand_forecaster": st.demand_forecaster.metrics,
            "anomaly_detector": st.anomaly_detector.metrics,
        },
    }
    response = st.copilot.answer(question, copilot_context)
    return CopilotResponse(**response)
