"""Inventory Intelligence decision engine.

Calculates Reorder Points, Recommended Reorder Quantities, stock coverage,
shortage classifications, and human-readable explanations using ML-forecasted
demand, current/reserved stock, incoming POs, supplier lead times, and safety stock.
"""

from __future__ import annotations

import math
from typing import Dict, List


def evaluate_inventory(
    spare_parts: List[Dict],
    suppliers: List[Dict],
    ml_demand_by_part: Dict[str, Dict[str, float]],
    lead_time_delta_days: int = 0,
    demand_increase_pct: float = 0.0,
    inventory_change_pct: float = 0.0,
) -> Dict[str, object]:
    """Evaluate all spare parts and produce reorder recommendations and KPIs."""
    sup_map = {s["supplier_id"]: s for s in suppliers}
    demand_mult = max(0.1, 1.0 + demand_increase_pct / 100.0)
    inv_mult = max(0.0, 1.0 + inventory_change_pct / 100.0)

    items: List[Dict] = []
    status_counts = {
        "Critical shortage": 0,
        "Low stock": 0,
        "Healthy": 0,
        "Overstock": 0,
    }
    total_inventory_value = 0.0
    total_reorder_units = 0
    total_reorder_cost = 0.0

    for part in spare_parts:
        pid = part["part_id"]
        sup = sup_map.get(part["supplier_id"], {})
        base_lt = int(part["lead_time_days"])
        effective_lt = max(1, base_lt + int(lead_time_delta_days))

        ml_info = ml_demand_by_part.get(pid, {})
        base_daily = float(ml_info.get("average_daily_demand", part["base_daily_demand"]))
        effective_daily = round(base_daily * demand_mult, 3)

        raw_current = int(part["current_stock"])
        effective_current = max(0, int(round(raw_current * inv_mult)))
        reserved = min(effective_current, int(part["reserved_stock"]))
        available = max(0, effective_current - reserved)
        on_order = int(part["on_order"])
        safety_stock = int(part["safety_stock"])

        # Core inventory formula
        reorder_point = round((effective_daily * effective_lt) + safety_stock, 1)
        raw_reorder_qty = max(0.0, reorder_point - available - on_order)
        recommended_order_qty = int(math.ceil(raw_reorder_qty))

        net_position = available + on_order
        coverage_days = round(available / max(effective_daily, 0.05), 1)
        lead_time_demand = round(effective_daily * effective_lt, 1)

        if (available < safety_stock and net_position < reorder_point * 0.70) or (
            coverage_days < effective_lt * 0.45 and recommended_order_qty > 0
        ):
            classification = "Critical shortage"
        elif recommended_order_qty > 0:
            classification = "Low stock"
        elif net_position > reorder_point * 1.90 and coverage_days > (effective_lt * 2.4 + 12):
            classification = "Overstock"
        else:
            classification = "Healthy"

        status_counts[classification] += 1
        part_value = round(effective_current * float(part["unit_cost"]), 2)
        order_cost = round(recommended_order_qty * float(part["unit_cost"]), 2)
        total_inventory_value += part_value
        total_reorder_units += recommended_order_qty
        total_reorder_cost += order_cost

        explanation = _build_explanation(
            part_name=part["name"],
            pid=pid,
            classification=classification,
            effective_daily=effective_daily,
            effective_lt=effective_lt,
            safety_stock=safety_stock,
            reorder_point=reorder_point,
            available=available,
            reserved=reserved,
            on_order=on_order,
            recommended_order_qty=recommended_order_qty,
            coverage_days=coverage_days,
            supplier_name=sup.get("name", part["supplier_id"]),
        )

        items.append(
            {
                "part_id": pid,
                "name": part["name"],
                "category": part["category"],
                "sku": part["sku"],
                "unit_cost": float(part["unit_cost"]),
                "criticality": part["criticality"],
                "storage_location": part["storage_location"],
                "supplier_id": part["supplier_id"],
                "supplier_name": sup.get("name", part["supplier_id"]),
                "supplier_reliability": sup.get("reliability_score", 0.9),
                "lead_time_days": effective_lt,
                "base_lead_time_days": base_lt,
                "current_stock": effective_current,
                "reserved_stock": reserved,
                "available_stock": available,
                "on_order": on_order,
                "safety_stock": safety_stock,
                "ml_average_daily_demand": effective_daily,
                "ml_14d_predicted_demand": round(effective_daily * 14.0, 1),
                "lead_time_demand": lead_time_demand,
                "reorder_point": reorder_point,
                "recommended_order_qty": recommended_order_qty,
                "estimated_order_cost": order_cost,
                "coverage_days": coverage_days,
                "inventory_value": part_value,
                "classification": classification,
                "explanation": explanation,
            }
        )

    # Sort critical shortages and highest reorder urgency first
    severity_rank = {"Critical shortage": 0, "Low stock": 1, "Healthy": 2, "Overstock": 3}
    items.sort(key=lambda x: (severity_rank[x["classification"]], -x["recommended_order_qty"], x["coverage_days"]))

    return {
        "summary": {
            "total_parts": len(items),
            "critical_shortages": status_counts["Critical shortage"],
            "low_stock": status_counts["Low stock"],
            "healthy": status_counts["Healthy"],
            "overstock": status_counts["Overstock"],
            "total_inventory_value": round(total_inventory_value, 2),
            "total_recommended_order_units": total_reorder_units,
            "total_recommended_order_cost": round(total_reorder_cost, 2),
        },
        "items": items,
    }


def _build_explanation(
    part_name: str,
    pid: str,
    classification: str,
    effective_daily: float,
    effective_lt: int,
    safety_stock: int,
    reorder_point: float,
    available: int,
    reserved: int,
    on_order: int,
    recommended_order_qty: int,
    coverage_days: float,
    supplier_name: str,
) -> str:
    base_formula = (
        f"Reorder Point = ({effective_daily:.2f}/day × {effective_lt}d lead time) + "
        f"{safety_stock} safety stock = {reorder_point:.1f} units."
    )
    stock_state = (
        f"Available stock is {available} ({reserved} reserved) with {on_order} on order "
        f"(~{coverage_days:.1f} days of coverage) from {supplier_name}."
    )
    if classification == "Critical shortage":
        return (
            f"CRITICAL SHORTAGE for {pid} ({part_name}). {base_formula} {stock_state} "
            f"Net position ({available + on_order}) is far below reorder point; "
            f"recommend immediate order of {recommended_order_qty} units."
        )
    if classification == "Low stock":
        return (
            f"LOW STOCK warning for {pid} ({part_name}). {base_formula} {stock_state} "
            f"Recommend reordering {recommended_order_qty} units to replenish buffer."
        )
    if classification == "Overstock":
        return (
            f"OVERSTOCK detected for {pid} ({part_name}). {base_formula} {stock_state} "
            f"Net position ({available + on_order}) significantly exceeds reorder point; hold new orders."
        )
    return (
        f"HEALTHY stock for {pid} ({part_name}). {base_formula} {stock_state} "
        f"No immediate replenishment required."
    )
