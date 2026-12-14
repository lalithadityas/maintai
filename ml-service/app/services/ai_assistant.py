"""Context-aware Python AI Maintenance Copilot (No external LLM required).

Supports both full natural-language questions and very short queries,
shorthand IDs (e.g. "m104", "sp1", "wo2001", "sup1"), single-word topics
("risk", "stock", "blocked", "overstock", "suppliers", "ml", "+10d"),
category/name lookups ("bearings", "pumps"), and fuzzy typo matching.
Designed with an extensible provider interface so an external LLM can be
plugged in later if desired.
"""

from __future__ import annotations

import difflib
import re
from typing import Dict, List, Optional, Tuple

from app.data_generator import CATEGORIES
from app.services.scenario_engine import run_simulation


class BaseCopilotProvider:
    """Extensible base interface for local or future LLM-backed assistants."""

    def answer(self, question: str, context: Dict[str, object]) -> Dict[str, object]:
        raise NotImplementedError


CATEGORY_ALIASES: Dict[str, List[str]] = {
    "Motor bearings": ["motor bearing", "motor bearings", "bearing", "bearings"],
    "Hydraulic filters": ["hydraulic filter", "hydraulic filters", "filter", "filters", "hydraulic"],
    "Cooling fans": ["cooling fan", "cooling fans", "fan", "fans", "blower"],
    "Drive belts": ["drive belt", "drive belts", "belt", "belts"],
    "Industrial sensors": ["industrial sensor", "industrial sensors", "sensor", "sensors"],
    "Pumps": ["pump", "pumps", "coolant pump", "vane pump"],
    "Electrical components": ["electrical component", "electrical components", "electrical", "contactor", "relay", "psu"],
}

FUZZY_TOPIC_MAP: Dict[str, str] = {
    "risk": "summary",
    "summary": "summary",
    "overview": "summary",
    "status": "summary",
    "plant": "summary",
    "health": "summary",
    "alerts": "summary",
    "alert": "summary",
    "top": "summary",
    "why": "why_top",
    "machine": "machines",
    "machines": "machines",
    "asset": "machines",
    "assets": "machines",
    "equipment": "machines",
    "anomaly": "machines",
    "anomalies": "machines",
    "vibration": "machines",
    "temperature": "machines",
    "temp": "machines",
    "pressure": "machines",
    "part": "parts",
    "parts": "parts",
    "spare": "parts",
    "spares": "parts",
    "shortage": "parts",
    "shortages": "parts",
    "stock": "parts",
    "inventory": "parts",
    "low": "parts",
    "overstock": "overstock",
    "excess": "overstock",
    "surplus": "overstock",
    "unused": "overstock",
    "reorder": "reorder",
    "order": "reorder",
    "orders": "reorder",
    "purchase": "reorder",
    "procure": "reorder",
    "replenish": "reorder",
    "buy": "reorder",
    "maintenance": "maintenance",
    "prioritize": "maintenance",
    "priorities": "maintenance",
    "priority": "maintenance",
    "jobs": "maintenance",
    "job": "maintenance",
    "workorder": "maintenance",
    "repair": "maintenance",
    "schedule": "maintenance",
    "pending": "maintenance",
    "blocked": "blocked",
    "blocking": "blocked",
    "stuck": "blocked",
    "simulate": "simulate",
    "simulation": "simulate",
    "whatif": "simulate",
    "delay": "simulate",
    "leadtime": "simulate",
    "supplier": "suppliers",
    "suppliers": "suppliers",
    "vendor": "suppliers",
    "vendors": "suppliers",
    "forecast": "ml_metrics",
    "demand": "ml_metrics",
    "metrics": "ml_metrics",
    "accuracy": "ml_metrics",
    "mae": "ml_metrics",
    "rmse": "ml_metrics",
    "model": "ml_metrics",
    "models": "ml_metrics",
    "help": "help",
    "hello": "help",
    "hi": "help",
    "hey": "help",
}


class DeterministicMaintAICopilot(BaseCopilotProvider):
    """Rule-, entity-, and fuzzy-intent grounded assistant operating on live MaintAI engines."""

    def answer(self, question: str, context: Dict[str, object]) -> Dict[str, object]:
        q_clean = question.strip()
        q_lower = q_clean.lower()
        tokens = re.findall(r"[a-z0-9+%-]+", q_lower)

        inv_eval: Dict = context["inventory_eval"]
        maint_eval: Dict = context["maintenance_eval"]
        assets: List[Dict] = maint_eval["assets"]
        work_orders: List[Dict] = maint_eval["work_orders"]
        parts: List[Dict] = inv_eval["items"]
        suppliers: List[Dict] = context["suppliers"]

        # 0. Greeting / short help
        if q_clean in ("?", "help", "hi", "hello", "hey") or any(
            p in q_lower for p in ("what can you do", "how to use", "commands", "capabilities")
        ):
            return self._handle_help(q_clean, inv_eval, maint_eval)

        # 1. Shorthand & standard entity extraction
        asset_id = self._extract_asset_id(q_clean, assets)
        part_id = self._extract_part_id(q_clean, parts)
        wo_id = self._extract_wo_id(q_clean, work_orders)
        sup_id = self._extract_supplier_id(q_clean, suppliers)

        # 2. What-If simulation intent (handles "7d", "+7 days", "lead time", "delay", "demand +20%")
        if self._is_simulation_query(q_lower, tokens):
            lt_delta, dem_pct, inv_pct = self._extract_sim_params(q_lower)
            return self._handle_simulation(q_clean, lt_delta, dem_pct, inv_pct, context)

        # 3. Direct entity lookups (work order, asset, part, supplier)
        if wo_id:
            return self._handle_work_order_detail(q_clean, wo_id, work_orders)
        if asset_id:
            return self._handle_asset_detail(q_clean, asset_id, assets, work_orders, parts)
        if part_id:
            return self._handle_part_detail(q_clean, part_id, parts, work_orders, q_lower, context)
        if sup_id:
            return self._handle_supplier_detail(q_clean, sup_id, suppliers, parts)

        # 4. Category lookup (e.g., "bearings", "pumps", "hydraulic filters")
        matched_cat = self._extract_category(q_lower)
        if matched_cat and not any(k in q_lower for k in ("forecast", "accuracy", "mae")):
            return self._handle_category_lookup(q_clean, matched_cat, parts)

        # 5. Exact phrase & keyword routing
        if any(k in q_lower for k in ("blocked", "blocking", "stuck")):
            return self._handle_blocked_jobs(q_clean, work_orders, maint_eval["summary"])

        if any(k in q_lower for k in ("overstock", "excess", "surplus", "unused")):
            return self._handle_overstock(q_clean, parts, inv_eval["summary"])

        if any(k in q_lower for k in ("supplier", "vendor")):
            return self._handle_suppliers_overview(q_clean, suppliers, parts)

        if any(k in q_lower for k in ("model", "metrics", "accuracy", "mae", "rmse", "random forest", "isolation forest", "forecast", "demand")):
            return self._handle_ml_metrics_and_forecast(q_clean, context, parts)

        if any(k in q_lower for k in ("highest risk", "at-risk", "at risk", "which machine", "critical machine", "anomal", "equipment", "vibration", "temperature", "pressure", "machine")):
            return self._handle_high_risk_machines(q_clean, assets, work_orders)

        if any(k in q_lower for k in ("critically low", "critical shortage", "shortage", "low stock", "out of stock", "which spare part", "spare part", "inventory", "stock", "parts")):
            return self._handle_critical_parts(q_clean, parts, inv_eval["summary"])

        if any(k in q_lower for k in ("reorder", "order today", "purchase", "procure", "replenish", "buy", "po")):
            return self._handle_reorder_today(q_clean, parts, inv_eval["summary"])

        if any(k in q_lower for k in ("prioriti", "maintenance", "work order", "schedule", "repair", "jobs", "pending", "urgent")):
            return self._handle_maintenance_priorities(q_clean, work_orders, maint_eval["summary"])

        if q_lower in ("why", "why?") or q_lower.startswith("why "):
            return self._handle_why_top(q_clean, assets, work_orders, parts)

        # 6. Substring search across part names, asset names, or production lines
        name_match = self._search_by_name_or_line(q_clean, q_lower, assets, parts)
        if name_match is not None:
            return name_match

        # 7. Fuzzy typo matching on short queries (e.g., "maintanence", "shortge", "reordr")
        fuzzy_topic = self._fuzzy_match_topic(tokens)
        if fuzzy_topic == "machines":
            return self._handle_high_risk_machines(q_clean, assets, work_orders)
        if fuzzy_topic == "parts":
            return self._handle_critical_parts(q_clean, parts, inv_eval["summary"])
        if fuzzy_topic == "overstock":
            return self._handle_overstock(q_clean, parts, inv_eval["summary"])
        if fuzzy_topic == "reorder":
            return self._handle_reorder_today(q_clean, parts, inv_eval["summary"])
        if fuzzy_topic == "maintenance":
            return self._handle_maintenance_priorities(q_clean, work_orders, maint_eval["summary"])
        if fuzzy_topic == "blocked":
            return self._handle_blocked_jobs(q_clean, work_orders, maint_eval["summary"])
        if fuzzy_topic == "simulate":
            lt_delta, dem_pct, inv_pct = self._extract_sim_params(q_lower)
            return self._handle_simulation(q_clean, lt_delta, dem_pct, inv_pct, context)
        if fuzzy_topic == "suppliers":
            return self._handle_suppliers_overview(q_clean, suppliers, parts)
        if fuzzy_topic == "ml_metrics":
            return self._handle_ml_metrics_and_forecast(q_clean, context, parts)
        if fuzzy_topic == "why_top":
            return self._handle_why_top(q_clean, assets, work_orders, parts)
        if fuzzy_topic == "help":
            return self._handle_help(q_clean, inv_eval, maint_eval)

        # 8. Default: grounded plant risk summary
        return self._handle_overall_summary(q_clean, inv_eval, maint_eval)

    # ---------- Entity & Intent Extractors ----------

    @staticmethod
    def _extract_asset_id(q_clean: str, assets: List[Dict]) -> Optional[str]:
        m = re.search(r"\bM[-\s]?(\d{3})\b", q_clean, re.IGNORECASE)
        if m:
            return f"M-{m.group(1)}"
        m2 = re.search(r"\bmachine\s+#?(\d{3})\b", q_clean, re.IGNORECASE)
        if m2:
            return f"M-{m2.group(1)}"
        # Exact 3-digit shorthand if it matches an asset number like "104"
        if re.fullmatch(r"\d{3}", q_clean.strip()):
            candidate = f"M-{q_clean.strip()}"
            if any(a["asset_id"] == candidate for a in assets):
                return candidate
        return None

    @staticmethod
    def _extract_part_id(q_clean: str, parts: List[Dict]) -> Optional[str]:
        m = re.search(r"\bSP[-\s]?(\d{1,3})\b", q_clean, re.IGNORECASE)
        if m:
            return f"SP-{int(m.group(1)):03d}"
        m2 = re.search(r"\bpart\s+#?(\d{1,3})\b", q_clean, re.IGNORECASE)
        if m2:
            candidate = f"SP-{int(m2.group(1)):03d}"
            if any(p["part_id"] == candidate for p in parts):
                return candidate
        return None

    @staticmethod
    def _extract_wo_id(q_clean: str, work_orders: List[Dict]) -> Optional[str]:
        m = re.search(r"\bWO[-\s]?(\d{1,4})\b", q_clean, re.IGNORECASE)
        if m:
            num = int(m.group(1))
            if num < 100:
                num = 2000 + num
            return f"WO-{num:04d}"
        return None

    @staticmethod
    def _extract_supplier_id(q_clean: str, suppliers: List[Dict]) -> Optional[str]:
        m = re.search(r"\bSUP[-\s]?(\d{1,2})\b", q_clean, re.IGNORECASE)
        if m:
            return f"SUP-{int(m.group(1)):02d}"
        q_low = q_clean.lower()
        if len(q_low) >= 4:
            for s in suppliers:
                first_word = s["name"].split()[0].lower()
                if first_word in q_low and len(first_word) >= 4:
                    return s["supplier_id"]
        return None

    @staticmethod
    def _extract_category(q_lower: str) -> Optional[str]:
        for cat, aliases in CATEGORY_ALIASES.items():
            if any(a in q_lower for a in aliases):
                return cat
        return None

    @staticmethod
    def _is_simulation_query(q_lower: str, tokens: List[str]) -> bool:
        if any(k in q_lower for k in ("lead time", "lead-time", "what if", "what-if", "simulat", "delay", "increases by", "shock")):
            return True
        if re.search(r"(^|\s)[+-]?\d+\s*d(ays?)?(\s|$)", q_lower) and "sp" not in q_lower and "forecast" not in q_lower:
            return True
        if any(t in ("simulate", "simulation", "delay") for t in tokens):
            return True
        return False

    @staticmethod
    def _extract_sim_params(q_lower: str) -> Tuple[int, float, float]:
        word_nums = {"seven": 7, "five": 5, "ten": 10, "fourteen": 14, "three": 3, "two": 2}
        days_match = re.search(r"([+-]?\d+)\s*(?:day|days|d\b)", q_lower)
        if days_match:
            lt_delta = max(-10, min(45, int(days_match.group(1))))
        else:
            lt_delta = next((v for k, v in word_nums.items() if k in q_lower), 7)

        dem_match = re.search(r"demand[^\d+-]*([+-]?\d+)\s*%", q_lower)
        dem_pct = float(dem_match.group(1)) if dem_match else 0.0

        inv_match = re.search(r"(?:inventory|stock)[^\d+-]*([+-]?\d+)\s*%", q_lower)
        inv_pct = float(inv_match.group(1)) if inv_match else 0.0

        return lt_delta, dem_pct, inv_pct

    @staticmethod
    def _fuzzy_match_topic(tokens: List[str]) -> Optional[str]:
        known_words = list(FUZZY_TOPIC_MAP.keys())
        for tok in tokens:
            if tok in FUZZY_TOPIC_MAP:
                return FUZZY_TOPIC_MAP[tok]
        for tok in tokens:
            if len(tok) >= 3:
                matches = difflib.get_close_matches(tok, known_words, n=1, cutoff=0.72)
                if matches:
                    return FUZZY_TOPIC_MAP[matches[0]]
        return None

    # ---------- Specialized Response Handlers ----------

    def _handle_help(self, question: str, inv_eval: Dict, maint_eval: Dict) -> Dict[str, object]:
        inv_s = inv_eval["summary"]
        m_s = maint_eval["summary"]
        answer = (
            f"MaintAI Copilot is connected to live ML forecasts, IsolationForest sensor scores, and plant inventory.\n"
            f"Current snapshot: {m_s['at_risk_equipment']} at-risk machines, {inv_s['critical_shortages']} critical shortages, "
            f"{m_s['pending_maintenance_jobs']} active work orders ({m_s['blocked_by_parts']} blocked).\n\n"
            f"You can ask full questions or quick shorthand queries:\n"
            f"• Machines & Assets: \"m104\", \"risk\", \"anomalies\", \"line b\"\n"
            f"• Spare Parts & Stock: \"sp1\", \"shortages\", \"reorder\", \"overstock\", \"bearings\"\n"
            f"• Work Orders & Vendors: \"wo2001\", \"blocked\", \"priorities\", \"suppliers\", \"sup01\"\n"
            f"• Simulation & ML Metrics: \"+7d\", \"lead time +10 days\", \"ml metrics\", \"forecast sp1 30d\""
        )
        return {
            "question": question,
            "intent": "assistant_help",
            "answer": answer,
            "highlights": [
                {"id": "M-104", "label": "Top Risk Asset", "metric": "Try typing: m104", "status": "Critical"},
                {"id": "SP-001", "label": "Critical Bearing", "metric": "Try typing: sp1", "status": "Critical shortage"},
            ],
            "recommended_actions": [
                "Try a quick query like \"m104\", \"sp1\", \"blocked\", or \"+7d\".",
            ],
            "referenced_entities": {},
        }

    def _handle_why_top(
        self, question: str, assets: List[Dict], work_orders: List[Dict], parts: List[Dict]
    ) -> Dict[str, object]:
        top_asset = assets[0]
        return self._handle_asset_detail(question, top_asset["asset_id"], assets, work_orders, parts)

    def _handle_high_risk_machines(
        self, question: str, assets: List[Dict], work_orders: List[Dict]
    ) -> Dict[str, object]:
        top_assets = assets[:5]
        at_risk_cnt = sum(1 for a in assets if a["health_status"] in ("Critical", "Warning"))
        lines = [
            f"Based on the latest IsolationForest sensor scoring and weighted risk model, "
            f"{at_risk_cnt} of {len(assets)} assets currently exhibit elevated operating risk:"
        ]
        highlights = []
        actions = []
        for idx, a in enumerate(top_assets, 1):
            sigs = ", ".join(a["detected_signals"]) if a["detected_signals"] else "Nominal readings"
            lines.append(
                f"{idx}. {a['asset_id']} ({a['name']}, {a['line']}): Risk Score {a['risk_score']}/100 | "
                f"Anomaly Score {a['anomaly_score']}/100 ({a['health_status']}) | Signals: {sigs}."
            )
            highlights.append(
                {
                    "id": a["asset_id"],
                    "label": a["name"],
                    "metric": f"Risk {a['risk_score']}/100 (Anomaly {a['anomaly_score']})",
                    "status": a["health_status"],
                }
            )
        top = top_assets[0]
        linked_wos = [w for w in work_orders if w["asset_id"] == top["asset_id"] and w["status"] != "Completed"]
        if linked_wos:
            actions.append(f"Execute {linked_wos[0]['work_order_id']} on {top['asset_id']} ({linked_wos[0]['recommended_action']})")
        actions.append(f"Inspect primary spare part {top['primary_part_id']} stock readiness before dispatching crew.")

        return {
            "question": question,
            "intent": "highest_risk_machines",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": actions,
            "referenced_entities": {"assets": [a["asset_id"] for a in top_assets]},
        }

    def _handle_critical_parts(
        self, question: str, parts: List[Dict], summary: Dict
    ) -> Dict[str, object]:
        crit = [p for p in parts if p["classification"] == "Critical shortage"]
        low = [p for p in parts if p["classification"] == "Low stock"]
        top_list = (crit + low)[:6]
        lines = [
            f"Inventory Intelligence currently flags {summary['critical_shortages']} spare parts in "
            f"Critical Shortage and {summary['low_stock']} in Low Stock (out of {summary['total_parts']} total parts):"
        ]
        highlights = []
        for idx, p in enumerate(top_list, 1):
            lines.append(
                f"{idx}. {p['part_id']} ({p['name']}): {p['available_stock']} available "
                f"({p['reserved_stock']} reserved, {p['on_order']} on order) vs Reorder Point {p['reorder_point']} "
                f"| ML Demand {p['ml_average_daily_demand']}/day | Lead Time {p['lead_time_days']}d "
                f"-> Recommend ordering {p['recommended_order_qty']} units."
            )
            highlights.append(
                {
                    "id": p["part_id"],
                    "label": p["name"],
                    "metric": f"Avail {p['available_stock']} / ROP {p['reorder_point']} -> Order {p['recommended_order_qty']}",
                    "status": p["classification"],
                }
            )
        return {
            "question": question,
            "intent": "critical_spare_parts",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": [
                f"Issue purchase orders immediately for the {len(crit)} critical-shortage SKUs, led by {top_list[0]['part_id']}."
                if top_list else "All critical parts are adequately stocked.",
                "Verify incoming PO schedules for suppliers with lead times >= 10 days.",
            ],
            "referenced_entities": {"parts": [p["part_id"] for p in top_list]},
        }

    def _handle_overstock(
        self, question: str, parts: List[Dict], summary: Dict
    ) -> Dict[str, object]:
        over = sorted(
            [p for p in parts if p["classification"] == "Overstock"],
            key=lambda x: -x["inventory_value"],
        )
        top_over = over[:6]
        total_val = sum(p["inventory_value"] for p in over)
        lines = [
            f"Inventory Intelligence identifies {summary['overstock']} Overstocked SKUs tying up "
            f"${total_val:,.2f} in working capital. Top excess inventory items:"
        ]
        highlights = []
        for idx, p in enumerate(top_over, 1):
            lines.append(
                f"{idx}. {p['part_id']} ({p['name']}): {p['available_stock']} available "
                f"(~{p['coverage_days']} days coverage) vs Reorder Point {p['reorder_point']} | Value ${p['inventory_value']:,.2f}."
            )
            highlights.append(
                {
                    "id": p["part_id"],
                    "label": p["name"],
                    "metric": f"{p['coverage_days']}d cover (${p['inventory_value']:,.0f})",
                    "status": p["classification"],
                }
            )
        return {
            "question": question,
            "intent": "overstock_analysis",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": [
                "Freeze automatic replenishment for Overstock SKUs until stock drops toward Reorder Point.",
                "Reallocate excess capital toward critical-shortage bearings and sensors.",
            ],
            "referenced_entities": {"parts": [p["part_id"] for p in top_over]},
        }

    def _handle_reorder_today(
        self, question: str, parts: List[Dict], summary: Dict
    ) -> Dict[str, object]:
        to_order = [p for p in parts if p["recommended_order_qty"] > 0]
        lines = [
            f"Today's replenishment plan covers {summary['total_recommended_order_units']} total units "
            f"(estimated PO value ${summary['total_recommended_order_cost']:,.2f}) across {len(to_order)} SKUs. "
            f"Top priority orders:"
        ]
        highlights = []
        for idx, p in enumerate(to_order[:6], 1):
            lines.append(
                f"{idx}. Order {p['recommended_order_qty']} x {p['part_id']} ({p['name']}) from {p['supplier_name']} "
                f"[{p['classification']}, est. ${p['estimated_order_cost']:,.2f}, {p['lead_time_days']}d lead time]."
            )
            highlights.append(
                {
                    "id": p["part_id"],
                    "label": f"Order {p['recommended_order_qty']} units",
                    "metric": f"${p['estimated_order_cost']:,.2f} ({p['lead_time_days']}d LT)",
                    "status": p["classification"],
                }
            )
        return {
            "question": question,
            "intent": "reorder_recommendations",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": [
                f"Release urgent PO for {to_order[0]['part_id']} ({to_order[0]['recommended_order_qty']} units) to {to_order[0]['supplier_name']}."
                if to_order else "No reorders required today.",
                "Bundle orders by supplier to reduce freight overhead where lead times align.",
            ],
            "referenced_entities": {"parts": [p["part_id"] for p in to_order[:6]]},
        }

    def _handle_asset_detail(
        self,
        question: str,
        asset_id: str,
        assets: List[Dict],
        work_orders: List[Dict],
        parts: List[Dict],
    ) -> Dict[str, object]:
        asset = next((a for a in assets if a["asset_id"] == asset_id), None)
        if not asset:
            return {
                "question": question,
                "intent": "asset_explanation",
                "answer": f"Asset {asset_id} was not found in the active plant registry (available: M-101 through M-125).",
                "highlights": [],
                "recommended_actions": ["Specify a valid asset ID such as M-104 (or shorthand 'm104')."],
                "referenced_entities": {},
            }

        readings = asset.get("latest_readings", {})
        sigs = ", ".join(asset.get("detected_signals", [])) or "No abnormal signals"
        part_map = {p["part_id"]: p for p in parts}
        pri_part = part_map.get(asset["primary_part_id"])
        linked_wos = [w for w in work_orders if w["asset_id"] == asset_id and w["status"] != "Completed"]

        lines = [
            f"{asset['asset_id']} ({asset['name']} on {asset['line']}) is classified as {asset['health_status']} "
            f"with an overall Risk Score of {asset['risk_score']}/100:",
            f"• IsolationForest Anomaly Score: {asset['anomaly_score']}/100 ({sigs}). Note: this flags unusual operating conditions relative to healthy baselines, not exact remaining useful life.",
            f"• Latest Telemetry: Temperature {readings.get('temperature', 'N/A')}°C, Vibration {readings.get('vibration', 'N/A')} mm/s, Pressure {readings.get('pressure', 'N/A')} bar, Runtime {asset['operating_hours']} hrs.",
            f"• Risk Factors: Asset Criticality {asset['criticality_score']}/100, Production Impact {asset['production_impact_score']}/100, Historical Failure Frequency {asset['historical_failure_frequency']}/yr.",
        ]
        if pri_part:
            lines.append(
                f"• Required Primary Spare ({pri_part['part_id']} - {pri_part['name']}): {pri_part['classification']} — "
                f"{pri_part['available_stock']} available ({pri_part['reserved_stock']} reserved, {pri_part['on_order']} on order), "
                f"Reorder Point {pri_part['reorder_point']}, recommended reorder {pri_part['recommended_order_qty']} units "
                f"({pri_part['lead_time_days']}-day supplier lead time from {pri_part['supplier_name']})."
            )
        if linked_wos:
            wo = linked_wos[0]
            lines.append(
                f"• Active Work Order {wo['work_order_id']}: {wo['title']} — Priority {wo['priority_score']}/100 "
                f"({wo['priority_classification']}), Parts Availability: {wo['parts_availability']}."
            )

        highlights = [
            {"id": asset_id, "label": "Anomaly Score", "metric": f"{asset['anomaly_score']}/100", "status": asset["health_status"]},
            {"id": "RISK", "label": "Composite Risk", "metric": f"{asset['risk_score']}/100", "status": asset["health_status"]},
        ]
        if pri_part:
            highlights.append(
                {"id": pri_part["part_id"], "label": "Primary Spare Stock", "metric": f"{pri_part['available_stock']} avail / order {pri_part['recommended_order_qty']}", "status": pri_part["classification"]}
            )

        actions = []
        if linked_wos:
            actions.append(linked_wos[0]["recommended_action"])
        if pri_part and pri_part["recommended_order_qty"] > 0:
            actions.append(
                f"Expedite PO for {pri_part['recommended_order_qty']} units of {pri_part['part_id']} from {pri_part['supplier_name']}."
            )

        return {
            "question": question,
            "intent": "asset_explanation",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": actions,
            "referenced_entities": {
                "assets": [asset_id],
                "parts": [asset["primary_part_id"]],
                "work_orders": [w["work_order_id"] for w in linked_wos],
            },
        }

    def _handle_part_detail(
        self,
        question: str,
        part_id: str,
        parts: List[Dict],
        work_orders: List[Dict],
        q_lower: str,
        context: Dict[str, object],
    ) -> Dict[str, object]:
        part = next((p for p in parts if p["part_id"] == part_id), None)
        if not part:
            return {
                "question": question,
                "intent": "part_explanation",
                "answer": f"Spare part {part_id} was not found in inventory (available: SP-001 through SP-105).",
                "highlights": [],
                "recommended_actions": ["Specify a valid spare-part ID such as SP-001 (or 'sp1')."],
                "referenced_entities": {},
            }

        horizon = 30 if "30" in q_lower else 7 if "7" in q_lower else 14
        forecast_line = f"ML {horizon}-day demand projection: {round(part['ml_average_daily_demand'] * horizon, 1)} units ({part['ml_average_daily_demand']}/day)."
        forecaster = context.get("demand_forecaster")
        cons_df = context.get("consumption_df")
        if forecaster is not None and cons_df is not None:
            raw_part = next((p for p in context["spare_parts"] if p["part_id"] == part_id), None)
            if raw_part:
                fc = forecaster.predict_part(raw_part, cons_df, horizon=horizon)
                forecast_line = (
                    f"RandomForest {horizon}-day forecast: {fc['total_predicted_demand']} units "
                    f"({fc['average_daily_demand']}/day) | Test MAE {fc['mae']} vs Baseline {fc['baseline_mae']}."
                )

        affected_wos = [
            w["work_order_id"]
            for w in work_orders
            if w["status"] != "Completed" and any(rp["part_id"] == part_id for rp in w["required_parts"])
        ]
        answer = (
            f"{part['explanation']}\n"
            f"• {forecast_line}\n"
            f"• Active work orders referencing {part_id}: {', '.join(affected_wos) if affected_wos else 'None'}."
        )
        return {
            "question": question,
            "intent": "part_explanation",
            "answer": answer,
            "highlights": [
                {
                    "id": part_id,
                    "label": part["name"],
                    "metric": f"Avail {part['available_stock']} | ROP {part['reorder_point']} | Order {part['recommended_order_qty']}",
                    "status": part["classification"],
                }
            ],
            "recommended_actions": [
                f"Order {part['recommended_order_qty']} units from {part['supplier_name']}."
                if part["recommended_order_qty"] > 0
                else f"No reorder needed for {part_id}."
            ],
            "referenced_entities": {"parts": [part_id], "work_orders": affected_wos},
        }

    def _handle_work_order_detail(
        self, question: str, wo_id: str, work_orders: List[Dict]
    ) -> Dict[str, object]:
        wo = next((w for w in work_orders if w["work_order_id"] == wo_id), None)
        if not wo:
            return {
                "question": question,
                "intent": "work_order_detail",
                "answer": f"Work order {wo_id} was not found (active range: WO-2001 through WO-2055).",
                "highlights": [],
                "recommended_actions": ["Specify a valid work-order ID such as WO-2001."],
                "referenced_entities": {},
            }
        parts_str = ", ".join(
            f"{rp['part_id']} (need {rp['quantity_required']}, avail {rp['available_stock']})"
            for rp in wo.get("required_parts", [])
        )
        answer = (
            f"{wo['work_order_id']} on {wo['asset_id']} ({wo['asset_name']}) — Status: {wo['status']}:\n"
            f"• Title: {wo['title']} ({wo['work_type']}, Urgency: {wo['urgency']}, Due: {wo['due_date']})\n"
            f"• Priority Score: {wo['priority_score']}/100 ({wo['priority_classification']}) | Asset Anomaly: {wo['anomaly_score']}/100\n"
            f"• Parts Availability: {wo['parts_availability']} ({parts_str})\n"
            f"• Reasoning: {wo['reason_for_prioritization']}"
        )
        return {
            "question": question,
            "intent": "work_order_detail",
            "answer": answer,
            "highlights": [
                {
                    "id": wo["work_order_id"],
                    "label": wo["asset_id"],
                    "metric": f"Priority {wo['priority_score']}/100 ({wo['status']})",
                    "status": wo["priority_classification"],
                },
                {
                    "id": "PARTS",
                    "label": "Spare Readiness",
                    "metric": parts_str or "None",
                    "status": wo["parts_availability"],
                },
            ],
            "recommended_actions": [wo["recommended_action"]],
            "referenced_entities": {
                "work_orders": [wo["work_order_id"]],
                "assets": [wo["asset_id"]],
                "parts": [rp["part_id"] for rp in wo.get("required_parts", [])],
            },
        }

    def _handle_supplier_detail(
        self, question: str, sup_id: str, suppliers: List[Dict], parts: List[Dict]
    ) -> Dict[str, object]:
        sup = next((s for s in suppliers if s["supplier_id"] == sup_id), None)
        if not sup:
            return self._handle_suppliers_overview(question, suppliers, parts)
        sup_parts = [p for p in parts if p["supplier_id"] == sup_id]
        short_parts = [p for p in sup_parts if p["classification"] in ("Critical shortage", "Low stock")]
        lines = [
            f"{sup['supplier_id']} — {sup['name']} ({sup['region']}):",
            f"• Lead Time: {sup['lead_time_days']} days | Reliability: {sup['reliability_score']:.2f} | On-Time Rate: {sup['on_time_rate']*100:.0f}%",
            f"• Supplied SKUs: {len(sup_parts)} total ({len(short_parts)} in Critical Shortage or Low Stock).",
        ]
        for p in short_parts[:4]:
            lines.append(
                f"  - {p['part_id']} ({p['name']}): {p['available_stock']} avail -> Order {p['recommended_order_qty']} ({p['classification']})"
            )
        return {
            "question": question,
            "intent": "supplier_detail",
            "answer": "\n".join(lines),
            "highlights": [
                {
                    "id": sup["supplier_id"],
                    "label": sup["name"],
                    "metric": f"{sup['lead_time_days']}d LT | {len(short_parts)} shortage SKUs",
                    "status": "Warning" if sup["lead_time_days"] >= 10 else "Healthy",
                }
            ],
            "recommended_actions": [
                f"Monitor {sup['name']} closely; {sup['lead_time_days']}d lead time amplifies stockout exposure."
                if sup["lead_time_days"] >= 10
                else f"Leverage {sup['name']}'s fast {sup['lead_time_days']}d lead time for urgent replenishment."
            ],
            "referenced_entities": {"parts": [p["part_id"] for p in short_parts[:4]]},
        }

    def _handle_suppliers_overview(
        self, question: str, suppliers: List[Dict], parts: List[Dict]
    ) -> Dict[str, object]:
        ranked = sorted(suppliers, key=lambda s: (-s["lead_time_days"], s["reliability_score"]))
        lines = [
            f"Supply Chain Risk across {len(suppliers)} active suppliers (sorted by longest lead time):"
        ]
        highlights = []
        for idx, s in enumerate(ranked[:5], 1):
            short_cnt = sum(
                1
                for p in parts
                if p["supplier_id"] == s["supplier_id"]
                and p["classification"] in ("Critical shortage", "Low stock")
            )
            lines.append(
                f"{idx}. {s['supplier_id']} ({s['name']}, {s['region']}): {s['lead_time_days']}d lead time | "
                f"On-Time {s['on_time_rate']*100:.0f}% | {short_cnt} shortage/low SKUs."
            )
            highlights.append(
                {
                    "id": s["supplier_id"],
                    "label": s["name"],
                    "metric": f"{s['lead_time_days']}d LT • {short_cnt} low SKUs",
                    "status": "Critical" if s["lead_time_days"] >= 13 and short_cnt > 0 else "Warning",
                }
            )
        return {
            "question": question,
            "intent": "suppliers_overview",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": [
                "Dual-source critical SKUs from long-lead suppliers (SUP-01 14d, SUP-11 13d) using domestic hubs (SUP-15 3d).",
            ],
            "referenced_entities": {},
        }

    def _handle_category_lookup(
        self, question: str, category: str, parts: List[Dict]
    ) -> Dict[str, object]:
        cat_parts = [p for p in parts if p["category"] == category]
        crit_cnt = sum(1 for p in cat_parts if p["classification"] == "Critical shortage")
        low_cnt = sum(1 for p in cat_parts if p["classification"] == "Low stock")
        lines = [
            f"Category '{category}' ({len(cat_parts)} SKUs): {crit_cnt} Critical Shortage, {low_cnt} Low Stock. Top items:"
        ]
        highlights = []
        for idx, p in enumerate(cat_parts[:5], 1):
            lines.append(
                f"{idx}. {p['part_id']} ({p['name']}): {p['available_stock']} avail / ROP {p['reorder_point']} "
                f"| Order {p['recommended_order_qty']} ({p['classification']})."
            )
            highlights.append(
                {
                    "id": p["part_id"],
                    "label": p["name"],
                    "metric": f"Avail {p['available_stock']} • Order {p['recommended_order_qty']}",
                    "status": p["classification"],
                }
            )
        return {
            "question": question,
            "intent": "category_lookup",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": [
                f"Prioritize replenishment for {cat_parts[0]['part_id']} in {category}."
                if cat_parts and cat_parts[0]["recommended_order_qty"] > 0
                else f"Category {category} is adequately stocked."
            ],
            "referenced_entities": {"parts": [p["part_id"] for p in cat_parts[:5]]},
        }

    def _handle_maintenance_priorities(
        self, question: str, work_orders: List[Dict], summary: Dict
    ) -> Dict[str, object]:
        active = [w for w in work_orders if w["status"] != "Completed"][:6]
        lines = [
            f"Out of {summary['pending_maintenance_jobs']} active maintenance jobs "
            f"({summary['blocked_by_parts']} currently blocked by spare-part shortages), top ranked priorities are:"
        ]
        highlights = []
        actions = []
        for idx, w in enumerate(active, 1):
            lines.append(
                f"{idx}. {w['work_order_id']} [{w['priority_classification']} - {w['priority_score']}/100] "
                f"{w['asset_id']} ({w['asset_name']}): {w['title']} | Parts: {w['parts_availability']}."
            )
            highlights.append(
                {
                    "id": w["work_order_id"],
                    "label": f"{w['asset_id']}: {w['title'][:36]}",
                    "metric": f"Priority {w['priority_score']}/100 ({w['parts_availability']})",
                    "status": w["priority_classification"],
                }
            )
        if active:
            actions.append(active[0]["recommended_action"])
        if len(active) > 1:
            actions.append(active[1]["recommended_action"])
        return {
            "question": question,
            "intent": "maintenance_prioritization",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": actions,
            "referenced_entities": {
                "work_orders": [w["work_order_id"] for w in active],
                "assets": list({w["asset_id"] for w in active}),
            },
        }

    def _handle_blocked_jobs(
        self, question: str, work_orders: List[Dict], summary: Dict
    ) -> Dict[str, object]:
        blocked = [
            w for w in work_orders
            if w["status"] != "Completed" and w["parts_availability"] == "Shortage - Blocking"
        ]
        lines = [
            f"{len(blocked)} active work orders (out of {summary['pending_maintenance_jobs']} pending) "
            f"are currently BLOCKED by insufficient spare-part stock:"
        ]
        highlights = []
        for idx, w in enumerate(blocked[:6], 1):
            short_parts = [
                f"{rp['part_id']} (need {rp['quantity_required']}, avail {rp['available_stock']})"
                for rp in w["required_parts"]
                if not rp["sufficient_for_job"]
            ]
            lines.append(
                f"{idx}. {w['work_order_id']} ({w['asset_id']}, Priority {w['priority_score']}/100): "
                f"Blocked by {', '.join(short_parts)}."
            )
            highlights.append(
                {
                    "id": w["work_order_id"],
                    "label": w["asset_id"],
                    "metric": f"Priority {w['priority_score']} • {', '.join(short_parts)}",
                    "status": "Shortage - Blocking",
                }
            )
        return {
            "question": question,
            "intent": "blocked_work_orders",
            "answer": "\n".join(lines),
            "highlights": highlights,
            "recommended_actions": [
                blocked[0]["recommended_action"] if blocked else "No work orders are blocked by spare-part shortages."
            ],
            "referenced_entities": {"work_orders": [w["work_order_id"] for w in blocked]},
        }

    def _handle_ml_metrics_and_forecast(
        self, question: str, context: Dict[str, object], parts: List[Dict]
    ) -> Dict[str, object]:
        mm = context.get("model_metrics", {})
        rf = mm.get("demand_forecaster", {})
        iso = mm.get("anomaly_detector", {})
        top_part = next((p for p in parts if p["part_id"] == "SP-001"), parts[0])
        answer = (
            f"Trained Scikit-learn Model Evaluation & Live Demand Summary:\n"
            f"• Model 1 — RandomForestRegressor (Demand Forecasting): Chronological split at {rf.get('split_date', 'N/A')} "
            f"({rf.get('train_rows', 0):,} train / {rf.get('test_rows', 0):,} test rows). "
            f"Test MAE: {rf.get('mae', 'N/A')} vs. 7-Day Moving Average Baseline MAE: {rf.get('baseline_mae', 'N/A')} "
            f"(+{rf.get('mae_improvement_pct', 0)}% improvement), RMSE: {rf.get('rmse', 'N/A')}.\n"
            f"• Model 2 — IsolationForest (Anomaly Detection): Trained on {iso.get('training_normal_observations', 0)} normal observations; "
            f"Recall on injected anomalies: {round((iso.get('recall', 0) or 0)*100, 1)}%, Normal False Positive Rate: {round((iso.get('normal_false_positive_rate', 0) or 0)*100, 1)}%.\n"
            f"• Featured SKU ({top_part['part_id']}): ML projects {top_part['ml_14d_predicted_demand']} units over 14 days ({top_part['ml_average_daily_demand']}/day)."
        )
        return {
            "question": question,
            "intent": "ml_metrics_and_forecast",
            "answer": answer,
            "highlights": [
                {"id": "RF", "label": "RandomForest MAE", "metric": f"{rf.get('mae', 'N/A')} vs {rf.get('baseline_mae', 'N/A')} baseline", "status": "Healthy"},
                {"id": "IF", "label": "IsolationForest Recall", "metric": f"{round((iso.get('recall', 0) or 0)*100, 0):.0f}% on injected anomalies", "status": "Healthy"},
            ],
            "recommended_actions": [
                "Ask 'sp1 30d' or click any SKU in Inventory Intelligence to inspect its 7/14/30-day recursive forecast.",
            ],
            "referenced_entities": {"parts": [top_part["part_id"]]},
        }

    def _handle_simulation(
        self,
        question: str,
        delta_days: int,
        dem_pct: float,
        inv_pct: float,
        context: Dict[str, object],
    ) -> Dict[str, object]:
        sim = run_simulation(
            spare_parts=context["spare_parts"],
            suppliers=context["suppliers"],
            assets=context["assets"],
            work_orders=context["work_orders"],
            ml_demand_by_part=context["ml_demand_by_part"],
            anomaly_by_asset=context["anomaly_by_asset"],
            lead_time_delta_days=delta_days,
            demand_increase_pct=dem_pct,
            inventory_change_pct=inv_pct,
        )
        comp = sim["comparison"]
        newly = sim["newly_critical_parts"]
        top_changes = sim["reorder_changes"][:4]
        lines = [
            f"Live What-If Simulation (Lead Time {delta_days:+d}d, Demand {dem_pct:+.0f}%, Inventory {inv_pct:+.0f}%):",
            f"• Critical Shortages: {comp['critical_shortages']['before']} -> {comp['critical_shortages']['after']} ({comp['critical_shortages']['delta']:+d})",
            f"• Low Stock Parts: {comp['low_stock']['before']} -> {comp['low_stock']['after']} ({comp['low_stock']['delta']:+d})",
            f"• Total Reorder Units Required: {comp['total_recommended_order_units']['before']} -> {comp['total_recommended_order_units']['after']} ({comp['total_recommended_order_units']['delta']:+d} units, ${comp['total_recommended_order_cost']['delta']:+,.2f})",
            f"• Work Orders Blocked by Parts: {comp['blocked_work_orders']['before']} -> {comp['blocked_work_orders']['after']} ({comp['blocked_work_orders']['delta']:+d})",
        ]
        if newly:
            lines.append(
                f"• Newly Critical Parts ({len(newly)}): " + ", ".join(f"{p['part_id']} ({p['name']})" for p in newly[:4])
            )
        if top_changes:
            lines.append("• Largest Reorder Increases:")
            for c in top_changes:
                lines.append(
                    f"  - {c['part_id']}: Reorder Point {c['before_rop']} -> {c['after_rop']}, "
                    f"Order Qty {c['before_reorder_qty']} -> {c['after_reorder_qty']} ({c['reorder_qty_delta']:+d})"
                )

        return {
            "question": question,
            "intent": "scenario_simulation",
            "answer": "\n".join(lines),
            "highlights": [
                {"id": "SHORT", "label": "Critical Shortages", "metric": f"{comp['critical_shortages']['before']} -> {comp['critical_shortages']['after']}", "status": "Critical" if comp["critical_shortages"]["delta"] > 0 else "Warning"},
                {"id": "UNITS", "label": "Reorder Volume", "metric": f"{comp['total_recommended_order_units']['delta']:+d} units", "status": "Warning"},
            ],
            "recommended_actions": [
                f"Increase safety-stock buffers on long-lead-time critical bearings and sensors before {delta_days:+d}d delays materialize.",
                "Qualify secondary domestic suppliers (e.g., SUP-15, 3d lead time) for single-sourced critical parts.",
            ],
            "referenced_entities": {"parts": [c["part_id"] for c in top_changes]},
        }

    def _search_by_name_or_line(
        self, question: str, q_lower: str, assets: List[Dict], parts: List[Dict]
    ) -> Optional[Dict[str, object]]:
        if len(q_lower) < 3:
            return None
        matched_assets = [
            a for a in assets if q_lower in a["name"].lower() or q_lower in a["line"].lower() or q_lower in a["asset_type"].lower()
        ]
        matched_parts = [
            p for p in parts if q_lower in p["name"].lower() or q_lower in p["sku"].lower()
        ]
        if matched_assets and not matched_parts:
            lines = [f"Assets matching '{question}' ({len(matched_assets)} found):"]
            highlights = []
            for a in matched_assets[:5]:
                lines.append(
                    f"• {a['asset_id']} ({a['name']}, {a['line']}): Risk {a['risk_score']}/100 | Anomaly {a['anomaly_score']}/100 ({a['health_status']})."
                )
                highlights.append(
                    {"id": a["asset_id"], "label": a["name"], "metric": f"Risk {a['risk_score']}/100", "status": a["health_status"]}
                )
            return {
                "question": question,
                "intent": "entity_search",
                "answer": "\n".join(lines),
                "highlights": highlights,
                "recommended_actions": [f"Ask '{matched_assets[0]['asset_id'].lower()}' for full telemetry and linked spare-part details."],
                "referenced_entities": {"assets": [a["asset_id"] for a in matched_assets[:5]]},
            }
        if matched_parts:
            lines = [f"Spare parts matching '{question}' ({len(matched_parts)} found):"]
            highlights = []
            for p in matched_parts[:5]:
                lines.append(
                    f"• {p['part_id']} ({p['name']}): {p['available_stock']} avail / ROP {p['reorder_point']} | Order {p['recommended_order_qty']} ({p['classification']})."
                )
                highlights.append(
                    {"id": p["part_id"], "label": p["name"], "metric": f"Avail {p['available_stock']} • Order {p['recommended_order_qty']}", "status": p["classification"]}
                )
            return {
                "question": question,
                "intent": "entity_search",
                "answer": "\n".join(lines),
                "highlights": highlights,
                "recommended_actions": [f"Ask '{matched_parts[0]['part_id'].lower()}' for its 14-day RandomForest forecast and reorder math."],
                "referenced_entities": {"parts": [p["part_id"] for p in matched_parts[:5]]},
            }
        return None

    def _handle_overall_summary(
        self, question: str, inv_eval: Dict, maint_eval: Dict
    ) -> Dict[str, object]:
        inv_s = inv_eval["summary"]
        m_s = maint_eval["summary"]
        top_asset = maint_eval["assets"][0]
        top_wo = maint_eval["work_orders"][0]
        top_part = inv_eval["items"][0]

        answer = (
            f"Plant Operations & Spare-Parts Risk Summary:\n"
            f"• Equipment Health: {m_s['at_risk_equipment']} of {m_s['total_assets']} monitored assets show abnormal operating signals "
            f"({m_s['critical_equipment']} Critical, {m_s['warning_equipment']} Warning). Highest risk asset is {top_asset['asset_id']} "
            f"({top_asset['name']}, Risk {top_asset['risk_score']}/100, Anomaly {top_asset['anomaly_score']}/100).\n"
            f"• Spare-Parts Inventory: Across {inv_s['total_parts']} SKUs (${inv_s['total_inventory_value']:,.2f} total value), "
            f"{inv_s['critical_shortages']} are in Critical Shortage and {inv_s['low_stock']} are Low Stock. "
            f"Recommended immediate replenishment: {inv_s['total_recommended_order_units']} units (${inv_s['total_recommended_order_cost']:,.2f}).\n"
            f"• Maintenance Queue: {m_s['pending_maintenance_jobs']} active work orders ({m_s['blocked_by_parts']} blocked by parts availability). "
            f"Top priority job is {top_wo['work_order_id']} on {top_wo['asset_id']} ({top_wo['priority_classification']}, {top_wo['priority_score']}/100)."
        )

        return {
            "question": question,
            "intent": "manufacturing_risk_summary",
            "answer": answer,
            "highlights": [
                {"id": top_asset["asset_id"], "label": "Top Risk Asset", "metric": f"Risk {top_asset['risk_score']}/100", "status": top_asset["health_status"]},
                {"id": top_part["part_id"], "label": "Most Urgent Spare", "metric": f"Order {top_part['recommended_order_qty']} units", "status": top_part["classification"]},
                {"id": top_wo["work_order_id"], "label": "Top Work Order", "metric": f"Priority {top_wo['priority_score']}/100", "status": top_wo["priority_classification"]},
            ],
            "recommended_actions": [
                top_wo["recommended_action"],
                f"Approve priority purchase orders led by {top_part['part_id']} ({top_part['recommended_order_qty']} units).",
            ],
            "referenced_entities": {
                "assets": [top_asset["asset_id"]],
                "parts": [top_part["part_id"]],
                "work_orders": [top_wo["work_order_id"]],
            },
        }
