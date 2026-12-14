"""What-If Scenario Simulation engine.

Recalculates inventory reorder points, reorder quantities, shortage
classifications, and maintenance work-order blocking/priority impacts
using the live Python decision engines.
"""

from __future__ import annotations

from typing import Dict, List

from app.services.inventory_engine import evaluate_inventory
from app.services.maintenance_engine import evaluate_maintenance


def run_simulation(
    spare_parts: List[Dict],
    suppliers: List[Dict],
    assets: List[Dict],
    work_orders: List[Dict],
    ml_demand_by_part: Dict[str, Dict[str, float]],
    anomaly_by_asset: Dict[str, Dict],
    lead_time_delta_days: int = 7,
    demand_increase_pct: float = 0.0,
    inventory_change_pct: float = 0.0,
) -> Dict[str, object]:
    """Compare baseline state against simulated supply/demand/inventory shocks."""
    base_inv = evaluate_inventory(
        spare_parts=spare_parts,
        suppliers=suppliers,
        ml_demand_by_part=ml_demand_by_part,
        lead_time_delta_days=0,
        demand_increase_pct=0.0,
        inventory_change_pct=0.0,
    )
    sim_inv = evaluate_inventory(
        spare_parts=spare_parts,
        suppliers=suppliers,
        ml_demand_by_part=ml_demand_by_part,
        lead_time_delta_days=lead_time_delta_days,
        demand_increase_pct=demand_increase_pct,
        inventory_change_pct=inventory_change_pct,
    )

    base_maint = evaluate_maintenance(
        assets=assets,
        work_orders=work_orders,
        anomaly_by_asset=anomaly_by_asset,
        inventory_items=base_inv["items"],
    )
    sim_maint = evaluate_maintenance(
        assets=assets,
        work_orders=work_orders,
        anomaly_by_asset=anomaly_by_asset,
        inventory_items=sim_inv["items"],
    )

    base_part_map = {item["part_id"]: item for item in base_inv["items"]}
    sim_part_map = {item["part_id"]: item for item in sim_inv["items"]}

    newly_critical_parts: List[Dict] = []
    reorder_changes: List[Dict] = []

    for pid, sim_item in sim_part_map.items():
        base_item = base_part_map[pid]
        if (
            sim_item["classification"] == "Critical shortage"
            and base_item["classification"] != "Critical shortage"
        ):
            newly_critical_parts.append(
                {
                    "part_id": pid,
                    "name": sim_item["name"],
                    "category": sim_item["category"],
                    "before_status": base_item["classification"],
                    "after_status": sim_item["classification"],
                    "before_reorder_qty": base_item["recommended_order_qty"],
                    "after_reorder_qty": sim_item["recommended_order_qty"],
                    "before_rop": base_item["reorder_point"],
                    "after_rop": sim_item["reorder_point"],
                }
            )

        qty_delta = sim_item["recommended_order_qty"] - base_item["recommended_order_qty"]
        if qty_delta != 0 or sim_item["classification"] != base_item["classification"]:
            reorder_changes.append(
                {
                    "part_id": pid,
                    "name": sim_item["name"],
                    "category": sim_item["category"],
                    "before_status": base_item["classification"],
                    "after_status": sim_item["classification"],
                    "before_lead_time": base_item["lead_time_days"],
                    "after_lead_time": sim_item["lead_time_days"],
                    "before_rop": base_item["reorder_point"],
                    "after_rop": sim_item["reorder_point"],
                    "before_reorder_qty": base_item["recommended_order_qty"],
                    "after_reorder_qty": sim_item["recommended_order_qty"],
                    "reorder_qty_delta": qty_delta,
                    "cost_delta": round(
                        sim_item["estimated_order_cost"] - base_item["estimated_order_cost"], 2
                    ),
                }
            )

    reorder_changes.sort(key=lambda x: (-abs(x["reorder_qty_delta"]), x["part_id"]))

    base_wo_map = {wo["work_order_id"]: wo for wo in base_maint["work_orders"]}
    priority_changes: List[Dict] = []
    for sim_wo in sim_maint["work_orders"]:
        base_wo = base_wo_map[sim_wo["work_order_id"]]
        score_delta = round(sim_wo["priority_score"] - base_wo["priority_score"], 1)
        if (
            score_delta != 0
            or sim_wo["priority_classification"] != base_wo["priority_classification"]
            or sim_wo["parts_availability"] != base_wo["parts_availability"]
        ):
            priority_changes.append(
                {
                    "work_order_id": sim_wo["work_order_id"],
                    "asset_id": sim_wo["asset_id"],
                    "title": sim_wo["title"],
                    "before_priority_score": base_wo["priority_score"],
                    "after_priority_score": sim_wo["priority_score"],
                    "priority_delta": score_delta,
                    "before_classification": base_wo["priority_classification"],
                    "after_classification": sim_wo["priority_classification"],
                    "before_parts_availability": base_wo["parts_availability"],
                    "after_parts_availability": sim_wo["parts_availability"],
                }
            )

    priority_changes.sort(key=lambda x: (-abs(x["priority_delta"]), -x["after_priority_score"]))

    b_sum = base_inv["summary"]
    s_sum = sim_inv["summary"]
    bm_sum = base_maint["summary"]
    sm_sum = sim_maint["summary"]

    return {
        "parameters": {
            "lead_time_delta_days": lead_time_delta_days,
            "demand_increase_pct": demand_increase_pct,
            "inventory_change_pct": inventory_change_pct,
        },
        "comparison": {
            "critical_shortages": {"before": b_sum["critical_shortages"], "after": s_sum["critical_shortages"], "delta": s_sum["critical_shortages"] - b_sum["critical_shortages"]},
            "low_stock": {"before": b_sum["low_stock"], "after": s_sum["low_stock"], "delta": s_sum["low_stock"] - b_sum["low_stock"]},
            "total_recommended_order_units": {"before": b_sum["total_recommended_order_units"], "after": s_sum["total_recommended_order_units"], "delta": s_sum["total_recommended_order_units"] - b_sum["total_recommended_order_units"]},
            "total_recommended_order_cost": {"before": b_sum["total_recommended_order_cost"], "after": s_sum["total_recommended_order_cost"], "delta": round(s_sum["total_recommended_order_cost"] - b_sum["total_recommended_order_cost"], 2)},
            "blocked_work_orders": {"before": bm_sum["blocked_by_parts"], "after": sm_sum["blocked_by_parts"], "delta": sm_sum["blocked_by_parts"] - bm_sum["blocked_by_parts"]},
            "critical_priority_jobs": {"before": bm_sum["priority_breakdown"]["Critical"], "after": sm_sum["priority_breakdown"]["Critical"], "delta": sm_sum["priority_breakdown"]["Critical"] - bm_sum["priority_breakdown"]["Critical"]},
        },
        "newly_critical_parts": newly_critical_parts,
        "reorder_changes": reorder_changes[:25],
        "priority_changes": priority_changes[:20],
        "simulated_inventory_summary": s_sum,
        "simulated_maintenance_summary": sm_sum,
    }
