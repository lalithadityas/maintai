"""Maintenance Prioritization decision engine.

Combines IsolationForest anomaly scores, asset criticality, historical failure
frequency, production impact, work-order urgency, and spare-part availability
into an explainable configurable weighted priority ranking.
"""

from __future__ import annotations

from typing import Dict, List, Optional

DEFAULT_WEIGHTS = {
    "historical_failure_risk": 0.35,
    "anomaly_score": 0.25,
    "asset_criticality": 0.25,
    "production_impact": 0.15,
}

WEIGHTS_DISCLAIMER = (
    "Configurable initial decision weights (35% historical failure risk, 25% ML anomaly score, "
    "25% asset criticality, 15% production impact) adjusted by work-order urgency and "
    "spare-part availability. Tune weights to reflect plant-specific operational policies."
)

URGENCY_BONUS = {
    "Emergency": 12.0,
    "High": 7.0,
    "Medium": 2.5,
    "Low": 0.0,
}


def evaluate_maintenance(
    assets: List[Dict],
    work_orders: List[Dict],
    anomaly_by_asset: Dict[str, Dict],
    inventory_items: List[Dict],
    weights: Optional[Dict[str, float]] = None,
) -> Dict[str, object]:
    """Compute asset risk profiles and prioritized maintenance work orders."""
    w = weights or DEFAULT_WEIGHTS
    inv_map = {item["part_id"]: item for item in inventory_items}

    # Build asset health & risk profiles
    asset_profiles: List[Dict] = []
    asset_profile_map: Dict[str, Dict] = {}

    for asset in assets:
        aid = asset["asset_id"]
        anom = anomaly_by_asset.get(aid, {})
        anom_score = float(anom.get("anomaly_score", 15.0))
        fail_freq = float(asset["historical_failure_frequency"])
        fail_risk_norm = min(100.0, round((fail_freq / 6.0) * 100.0, 1))
        crit_score = float(asset["criticality_score"])
        prod_impact = float(asset["production_impact_score"])

        risk_score = round(
            (w["historical_failure_risk"] * fail_risk_norm)
            + (w["anomaly_score"] * anom_score)
            + (w["asset_criticality"] * crit_score)
            + (w["production_impact"] * prod_impact),
            1,
        )

        # Check required parts health for this asset
        part_statuses = []
        has_shortage = False
        for pid in asset.get("required_part_ids", []):
            p_info = inv_map.get(pid)
            if p_info:
                if p_info["classification"] in ("Critical shortage", "Low stock"):
                    has_shortage = True
                part_statuses.append(
                    {
                        "part_id": pid,
                        "name": p_info["name"],
                        "available_stock": p_info["available_stock"],
                        "classification": p_info["classification"],
                        "recommended_order_qty": p_info["recommended_order_qty"],
                    }
                )

        profile = {
            "asset_id": aid,
            "name": asset["name"],
            "line": asset["line"],
            "asset_type": asset["asset_type"],
            "criticality_score": crit_score,
            "criticality_level": asset["criticality_level"],
            "production_impact_score": prod_impact,
            "historical_failure_frequency": fail_freq,
            "historical_failure_risk_score": fail_risk_norm,
            "operating_hours": asset["operating_hours"],
            "primary_part_id": asset["primary_part_id"],
            "required_parts_status": part_statuses,
            "has_parts_shortage": has_shortage,
            "anomaly_score": anom_score,
            "is_anomaly": bool(anom.get("is_anomaly", False)),
            "health_status": anom.get("status", "Healthy"),
            "detected_signals": anom.get("detected_signals", []),
            "latest_readings": anom.get("latest_readings", {}),
            "risk_score": risk_score,
        }
        asset_profiles.append(profile)
        asset_profile_map[aid] = profile

    asset_profiles.sort(key=lambda x: (-x["risk_score"], -x["anomaly_score"]))

    # Prioritize work orders
    prioritized_orders: List[Dict] = []
    priority_counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    pending_count = 0
    blocked_count = 0

    for wo in work_orders:
        aid = wo["asset_id"]
        ap = asset_profile_map.get(aid, {})
        base_risk = float(ap.get("risk_score", 40.0))
        urg_bonus = URGENCY_BONUS.get(wo["urgency"], 0.0)

        req_parts_detail = []
        all_available = True
        any_shortage_critical = False
        shortage_names = []

        for rp in wo.get("required_parts", []):
            pid = rp["part_id"]
            qty_needed = int(rp["quantity"])
            p_info = inv_map.get(pid)
            avail = int(p_info["available_stock"]) if p_info else 0
            p_class = p_info["classification"] if p_info else "Unknown"
            p_name = p_info["name"] if p_info else pid
            in_stock_for_job = avail >= qty_needed
            if not in_stock_for_job:
                all_available = False
                shortage_names.append(f"{pid} (need {qty_needed}, avail {avail})")
            if p_class == "Critical shortage":
                any_shortage_critical = True

            req_parts_detail.append(
                {
                    "part_id": pid,
                    "name": p_name,
                    "quantity_required": qty_needed,
                    "available_stock": avail,
                    "on_order": int(p_info["on_order"]) if p_info else 0,
                    "lead_time_days": int(p_info["lead_time_days"]) if p_info else 0,
                    "classification": p_class,
                    "sufficient_for_job": in_stock_for_job,
                }
            )

        if not all_available:
            parts_availability = "Shortage - Blocking"
            parts_bonus = 6.0
        elif any_shortage_critical:
            parts_availability = "Partial / Low Buffer"
            parts_bonus = 3.0
        else:
            parts_availability = "All Available"
            parts_bonus = 0.0

        is_completed = wo["status"] == "Completed"
        if is_completed:
            priority_score = round(base_risk * 0.35, 1)
            classification = "Low"
        else:
            pending_count += 1
            if not all_available:
                blocked_count += 1
            priority_score = round(min(100.0, base_risk + urg_bonus + parts_bonus), 1)
            if priority_score >= 76.0 or (ap.get("health_status") == "Critical" and wo["urgency"] == "Emergency"):
                classification = "Critical"
            elif priority_score >= 58.0:
                classification = "High"
            elif priority_score >= 40.0:
                classification = "Medium"
            else:
                classification = "Low"

        if not is_completed:
            priority_counts[classification] += 1

        reason = _build_priority_reason(
            wo=wo,
            ap=ap,
            base_risk=base_risk,
            priority_score=priority_score,
            parts_availability=parts_availability,
            shortage_names=shortage_names,
        )
        recommended_action = _build_recommended_action(
            wo=wo,
            ap=ap,
            classification=classification,
            parts_availability=parts_availability,
            req_parts_detail=req_parts_detail,
        )

        prioritized_orders.append(
            {
                "work_order_id": wo["work_order_id"],
                "asset_id": aid,
                "asset_name": ap.get("name", aid),
                "line": ap.get("line", ""),
                "title": wo["title"],
                "description": wo["description"],
                "work_type": wo["work_type"],
                "urgency": wo["urgency"],
                "status": wo["status"],
                "due_date": wo["due_date"],
                "created_at": wo["created_at"],
                "estimated_downtime_hours": wo["estimated_downtime_hours"],
                "anomaly_score": ap.get("anomaly_score", 0.0),
                "asset_health_status": ap.get("health_status", "Healthy"),
                "detected_signals": ap.get("detected_signals", []),
                "risk_score": base_risk,
                "priority_score": priority_score,
                "priority_classification": classification,
                "parts_availability": parts_availability,
                "required_parts": req_parts_detail,
                "reason_for_prioritization": reason,
                "recommended_action": recommended_action,
            }
        )

    # Active jobs sorted highest priority first, completed jobs at bottom
    prioritized_orders.sort(
        key=lambda x: (1 if x["status"] == "Completed" else 0, -x["priority_score"], x["work_order_id"])
    )

    at_risk_assets = [a for a in asset_profiles if a["health_status"] in ("Critical", "Warning")]

    return {
        "summary": {
            "total_assets": len(asset_profiles),
            "at_risk_equipment": len(at_risk_assets),
            "critical_equipment": sum(1 for a in asset_profiles if a["health_status"] == "Critical"),
            "warning_equipment": sum(1 for a in asset_profiles if a["health_status"] == "Warning"),
            "total_work_orders": len(prioritized_orders),
            "pending_maintenance_jobs": pending_count,
            "blocked_by_parts": blocked_count,
            "priority_breakdown": priority_counts,
        },
        "weights": w,
        "weights_note": WEIGHTS_DISCLAIMER,
        "assets": asset_profiles,
        "work_orders": prioritized_orders,
    }


def _build_priority_reason(
    wo: Dict,
    ap: Dict,
    base_risk: float,
    priority_score: float,
    parts_availability: str,
    shortage_names: List[str],
) -> str:
    signals = ", ".join(ap.get("detected_signals", [])) or "Nominal operating readings"
    parts_note = (
        f"Blocked by spare-part shortage ({'; '.join(shortage_names)})."
        if shortage_names
        else f"Parts status: {parts_availability}."
    )
    return (
        f"Asset {wo['asset_id']} risk score is {base_risk}/100 "
        f"(anomaly {ap.get('anomaly_score', 0)}/100: {signals}; "
        f"criticality {ap.get('criticality_score', 0)}/100; "
        f"failure rate {ap.get('historical_failure_frequency', 0)}/yr) with "
        f"{wo['urgency']} work-order urgency -> Priority {priority_score}/100. {parts_note}"
    )


def _build_recommended_action(
    wo: Dict,
    ap: Dict,
    classification: str,
    parts_availability: str,
    req_parts_detail: List[Dict],
) -> str:
    if wo["status"] == "Completed":
        return "Work order completed. Continue baseline sensor monitoring."
    if parts_availability == "Shortage - Blocking":
        short_parts = [p["part_id"] for p in req_parts_detail if not p["sufficient_for_job"]]
        return (
            f"Expedite emergency procurement for {', '.join(short_parts)} and schedule "
            f"immediate maintenance window on {wo['asset_id']} once parts arrive."
        )
    if classification == "Critical":
        return (
            f"Dispatch maintenance crew immediately to {wo['asset_id']} ({ap.get('line', '')}); "
            f"required spares are allocated/staged."
        )
    if classification == "High":
        return f"Schedule priority inspection on {wo['asset_id']} within current shift cycle."
    return f"Execute during next planned maintenance window ({wo['due_date']})."
