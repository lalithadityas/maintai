"""Deterministic synthetic industrial dataset generator for MaintAI.

Generates interconnected datasets across suppliers, spare parts, historical
consumption, industrial assets, sensor observations, and maintenance work orders,
always preserving the seeded critical demonstration scenario (Machine M-104 <->
Motor Bearing SP-001 <-> Supplier SUP-01 <-> Work Order WO-2001).
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"

CATEGORIES = [
    "Motor bearings",
    "Hydraulic filters",
    "Cooling fans",
    "Drive belts",
    "Industrial sensors",
    "Pumps",
    "Electrical components",
]

PART_TEMPLATES: Dict[str, List[str]] = {
    "Motor bearings": [
        "Heavy-Duty Ceramic Motor Bearing",
        "Deep Groove Ball Bearing",
        "Angular Contact Spindle Bearing",
        "Spherical Roller Bearing",
        "Sealed Tapered Bearing",
    ],
    "Hydraulic filters": [
        "High-Pressure Hydraulic Return Filter",
        "Inline Suction Strainer Element",
        "Micro-Glass Pressure Filter Cartridge",
        "Spin-On Hydraulic Oil Filter",
        "Servo Valve Pilot Filter",
    ],
    "Cooling fans": [
        "Brushless Axial Cabinet Cooling Fan",
        "Variable-Speed Spindle Blower",
        "Centrifugal Heat Exchanger Fan",
        "IP65 Industrial Exhaust Fan",
        "Compact Drive Cooling Impeller",
    ],
    "Drive belts": [
        "Reinforced Kevlar Timing Belt",
        "Multi-Ribbed Serpentine V-Belt",
        "Synchronous Poly-Chain Drive Belt",
        "Heavy-Duty Wedge Belt",
        "Antistatic Conveyor Drive Belt",
    ],
    "Industrial sensors": [
        "Tri-Axial Piezo Vibration Accelerometer",
        "PT100 RTD Thermal Probe",
        "Differential Pressure Transducer",
        "Inductive Proximity Sensor M12",
        "Optical Spindle Speed Encoder",
    ],
    "Pumps": [
        "Variable Displacement Vane Pump",
        "High-Pressure Coolant Gear Pump",
        "Centrifugal Chiller Circulator Pump",
        "Positive Displacement Lube Pump",
        "Submersible Sump Transfer Pump",
    ],
    "Electrical components": [
        "3-Phase Solid State Contactor",
        "24VDC DIN-Rail Switching PSU",
        "Thermal Overload Protection Relay",
        "VFD IGBT Gate Driver Module",
        "Shielded Servo Encoder Cable Assembly",
    ],
}

ASSET_TYPES = [
    ("High-Speed CNC Spindle", "Line B - Precision Machining"),
    ("Hydraulic Stamping Press", "Line A - Heavy Forming"),
    ("Automated Assembly Conveyor", "Line C - Final Assembly"),
    ("Industrial Chiller & Cooling Tower", "Utilities - Plant Cooling"),
    ("Robotic Welding Cell", "Line A - Body Joining"),
    ("Precision Grinding Mill", "Line B - Precision Machining"),
    ("Rotary Screw Air Compressor", "Utilities - Compressed Air"),
    ("Coolant Filtration & Pump Skid", "Line B - Precision Machining"),
]

STORAGE_ZONES = ["Zone A-01", "Zone A-02", "Zone B-01", "Zone B-04", "Zone C-02", "Vault-Crit"]


def ensure_datasets(force: bool = False) -> Dict[str, Path]:
    """Create all interconnected datasets if missing (or when forced)."""
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    paths = {
        "suppliers": DATASETS_DIR / "suppliers.json",
        "spare_parts": DATASETS_DIR / "spare_parts.json",
        "assets": DATASETS_DIR / "assets.json",
        "consumption": DATASETS_DIR / "consumption_history.csv",
        "sensors": DATASETS_DIR / "sensor_observations.csv",
        "work_orders": DATASETS_DIR / "work_orders.json",
    }
    if not force and all(p.exists() for p in paths.values()):
        return paths

    rng = np.random.default_rng(42)
    py_rng = random.Random(42)
    anchor_date = datetime(2026, 12, 14)

    suppliers = _generate_suppliers(py_rng)
    spare_parts = _generate_spare_parts(suppliers, rng, py_rng)
    consumption_df = _generate_consumption_history(spare_parts, anchor_date, rng)
    assets = _generate_assets(spare_parts, py_rng)
    sensors_df = _generate_sensor_observations(assets, anchor_date, rng)
    work_orders = _generate_work_orders(assets, spare_parts, anchor_date, py_rng)

    paths["suppliers"].write_text(json.dumps(suppliers, indent=2), encoding="utf-8")
    paths["spare_parts"].write_text(json.dumps(spare_parts, indent=2), encoding="utf-8")
    paths["assets"].write_text(json.dumps(assets, indent=2), encoding="utf-8")
    consumption_df.to_csv(paths["consumption"], index=False)
    sensors_df.to_csv(paths["sensors"], index=False)
    paths["work_orders"].write_text(json.dumps(work_orders, indent=2), encoding="utf-8")

    return paths


def _generate_suppliers(py_rng: random.Random) -> List[Dict]:
    supplier_names = [
        ("SUP-01", "Apex Precision Bearings", "Germany", 14, 0.84, 0.81),
        ("SUP-02", "HydraFlow Industrial Systems", "USA", 8, 0.92, 0.90),
        ("SUP-03", "ThermoAir Cooling Tech", "Japan", 10, 0.95, 0.94),
        ("SUP-04", "BeltCore Power Transmission", "India", 5, 0.91, 0.89),
        ("SUP-05", "Sensora Metrology GmbH", "Germany", 12, 0.94, 0.91),
        ("SUP-06", "Vortex Fluid Dynamics", "USA", 9, 0.89, 0.86),
        ("SUP-07", "VoltGuard Automation", "South Korea", 7, 0.93, 0.92),
        ("SUP-08", "SKF-Equivalent Precision Co.", "Sweden", 11, 0.96, 0.95),
        ("SUP-09", "Bharat Heavy Spares Ltd.", "India", 4, 0.88, 0.85),
        ("SUP-10", "Kinetix Servo & Controls", "Taiwan", 9, 0.91, 0.88),
        ("SUP-11", "Nordic Seal & Filter AB", "Finland", 13, 0.90, 0.87),
        ("SUP-12", "Midwest Motion Components", "USA", 6, 0.94, 0.93),
        ("SUP-13", "Osaka Rotary Equipment", "Japan", 11, 0.95, 0.93),
        ("SUP-14", "EuroDrive Mechanicals", "Italy", 10, 0.87, 0.84),
        ("SUP-15", "Tata Industrial Supply Hub", "India", 3, 0.97, 0.96),
    ]
    suppliers = []
    for sid, name, region, lt, rel, otr in supplier_names:
        suppliers.append(
            {
                "supplier_id": sid,
                "name": name,
                "region": region,
                "lead_time_days": lt,
                "reliability_score": rel,
                "on_time_rate": otr,
                "contact_email": f"orders@{sid.lower()}.industrial-supply.example",
            }
        )
    return suppliers


def _generate_spare_parts(
    suppliers: List[Dict], rng: np.random.Generator, py_rng: random.Random
) -> List[Dict]:
    parts: List[Dict] = []
    supplier_by_cat = {
        "Motor bearings": ["SUP-01", "SUP-08", "SUP-15"],
        "Hydraulic filters": ["SUP-02", "SUP-11", "SUP-09"],
        "Cooling fans": ["SUP-03", "SUP-12", "SUP-15"],
        "Drive belts": ["SUP-04", "SUP-09", "SUP-14"],
        "Industrial sensors": ["SUP-05", "SUP-10", "SUP-07"],
        "Pumps": ["SUP-06", "SUP-13", "SUP-02"],
        "Electrical components": ["SUP-07", "SUP-10", "SUP-12"],
    }
    sup_map = {s["supplier_id"]: s for s in suppliers}

    # 105 spare parts: 15 per category
    total_parts = 105
    for idx in range(1, total_parts + 1):
        part_id = f"SP-{idx:03d}"
        category = CATEGORIES[(idx - 1) % len(CATEGORIES)]
        templates = PART_TEMPLATES[category]
        base_name = templates[(idx - 1) // len(CATEGORIES) % len(templates)]

        if part_id == "SP-001":
            # Seeded demo spare part linked to M-104 and SUP-01
            parts.append(
                {
                    "part_id": "SP-001",
                    "name": "Heavy-Duty Ceramic Motor Bearing 6312",
                    "category": "Motor bearings",
                    "sku": "BRG-6312-CER",
                    "unit_cost": 420.0,
                    "current_stock": 6,
                    "reserved_stock": 3,
                    "on_order": 2,
                    "safety_stock": 10,
                    "supplier_id": "SUP-01",
                    "lead_time_days": 14,
                    "criticality": "Critical",
                    "base_daily_demand": 2.75,
                    "storage_location": "Vault-Crit",
                }
            )
            continue

        sup_id = py_rng.choice(supplier_by_cat[category])
        lead_time = int(sup_map[sup_id]["lead_time_days"])
        base_demand = round(float(rng.uniform(0.45, 3.2)), 2)

        # Create realistic spread of inventory states:
        # ~10% critical shortage, ~18% low stock, ~54% healthy, ~18% overstock
        regime = idx % 11
        safety_stock = max(4, int(round(base_demand * 3.5)))
        expected_lt_demand = base_demand * lead_time

        if regime == 1:  # Critical shortage
            criticality = py_rng.choice(["Critical", "High"])
            current_stock = max(1, int(round(expected_lt_demand * 0.28)))
            reserved_stock = min(current_stock, max(1, int(round(current_stock * 0.35))))
            on_order = py_rng.choice([0, 0, 2])
        elif regime in (2, 3):  # Low stock
            criticality = py_rng.choice(["High", "Medium"])
            current_stock = max(3, int(round((expected_lt_demand + safety_stock) * 0.72)))
            reserved_stock = min(current_stock // 3, py_rng.randint(1, 3))
            on_order = py_rng.choice([0, 2, 4])
        elif regime in (4, 5):  # Overstock
            criticality = py_rng.choice(["Low", "Medium"])
            current_stock = int(round((expected_lt_demand + safety_stock) * 2.45 + 12))
            reserved_stock = py_rng.randint(0, 2)
            on_order = 0
        else:  # Healthy
            criticality = py_rng.choice(["Critical", "High", "Medium", "Low"])
            current_stock = int(round((expected_lt_demand + safety_stock) * 1.28 + 3))
            reserved_stock = min(current_stock // 4, py_rng.randint(0, 4))
            on_order = py_rng.choice([0, 0, 5])

        cost_map = {
            "Motor bearings": (180, 650),
            "Hydraulic filters": (45, 220),
            "Cooling fans": (90, 380),
            "Drive belts": (35, 160),
            "Industrial sensors": (150, 720),
            "Pumps": (450, 1850),
            "Electrical components": (80, 520),
        }
        lo, hi = cost_map[category]
        unit_cost = round(float(rng.uniform(lo, hi)), 2)

        parts.append(
            {
                "part_id": part_id,
                "name": f"{base_name} #{100 + idx}",
                "category": category,
                "sku": f"{category[:3].upper()}-{1000 + idx}",
                "unit_cost": unit_cost,
                "current_stock": current_stock,
                "reserved_stock": reserved_stock,
                "on_order": on_order,
                "safety_stock": safety_stock,
                "supplier_id": sup_id,
                "lead_time_days": lead_time,
                "criticality": criticality,
                "base_daily_demand": base_demand,
                "storage_location": py_rng.choice(STORAGE_ZONES),
            }
        )

    return parts


def _generate_consumption_history(
    spare_parts: List[Dict], anchor_date: datetime, rng: np.random.Generator
) -> pd.DataFrame:
    days = 365
    dates = [anchor_date - timedelta(days=days - 1 - d) for d in range(days)]

    # Plant-wide daily production activity index (weekday higher, seasonal wave, gradual growth)
    t_arr = np.arange(days)
    seasonal_wave = 0.14 * np.sin(2 * np.pi * t_arr / 90.0) + 0.08 * np.cos(2 * np.pi * t_arr / 30.0)
    plant_trend = 0.08 * (t_arr / days)
    dow_arr = np.array([d.weekday() for d in dates])
    weekend_factor = np.where(dow_arr >= 5, 0.72, 1.06)
    base_activity = np.clip(1.0 + seasonal_wave + plant_trend + rng.normal(0, 0.03, days), 0.68, 1.38)
    daily_activity = np.round(base_activity * weekend_factor, 3)

    rows: List[Dict] = []
    date_strs = [d.strftime("%Y-%m-%d") for d in dates]

    for part in spare_parts:
        pid = part["part_id"]
        cat = part["category"]
        base_d = float(part["base_daily_demand"])
        cat_phase = (CATEGORIES.index(cat) * 0.7)

        # Autoregressive + activity-driven + seasonal demand signal
        part_wave = 1.0 + 0.16 * np.sin(2 * np.pi * t_arr / 60.0 + cat_phase)
        if pid == "SP-001":
            # Seeded recent demand surge for SP-001 over the last 45 days
            ramp = np.where(t_arr > 320, 1.0 + 0.35 * ((t_arr - 320) / 45.0), 1.0)
        else:
            ramp = 1.0 + rng.uniform(-0.05, 0.12) * (t_arr / days)

        # Maintenance spikes (~3% of days)
        spikes = (rng.random(days) < 0.032).astype(int)
        if pid == "SP-001":
            spikes[-5] = 1
            spikes[-14] = 1

        prev_val = base_d
        for i in range(days):
            expected = base_d * daily_activity[i] * part_wave[i] * ramp[i]
            # Smooth AR(1) coupling so lag_1 & rolling_mean carry genuine predictive power
            mean_rate = 0.72 * expected + 0.28 * prev_val + (spikes[i] * max(1.5, base_d * 0.9))
            qty = float(max(0.0, round(rng.poisson(max(0.1, mean_rate)) + rng.uniform(-0.15, 0.15), 2)))
            qty_int = int(max(0, round(qty)))
            prev_val = 0.65 * expected + 0.35 * qty_int
            rows.append(
                {
                    "date": date_strs[i],
                    "part_id": pid,
                    "category": cat,
                    "consumption": qty_int,
                    "production_activity": float(daily_activity[i]),
                    "maintenance_spike": int(spikes[i]),
                    "day_of_week": int(dow_arr[i]),
                }
            )

    return pd.DataFrame(rows)


def _generate_assets(spare_parts: List[Dict], py_rng: random.Random) -> List[Dict]:
    parts_by_cat: Dict[str, List[str]] = {c: [] for c in CATEGORIES}
    for p in spare_parts:
        parts_by_cat[p["category"]].append(p["part_id"])

    assets: List[Dict] = []
    for i in range(1, 26):
        aid = f"M-{100 + i}"
        if aid == "M-104":
            assets.append(
                {
                    "asset_id": "M-104",
                    "name": "CNC Spindle Drive Unit #4",
                    "line": "Line B - Precision Machining",
                    "asset_type": "High-Speed CNC Spindle",
                    "criticality_score": 95,
                    "criticality_level": "Critical",
                    "production_impact_score": 92,
                    "historical_failure_frequency": 5.4,
                    "operating_hours": 14820,
                    "primary_part_id": "SP-001",
                    "required_part_ids": ["SP-001", "SP-042", "SP-078"],
                }
            )
            continue

        atype, line = ASSET_TYPES[(i - 1) % len(ASSET_TYPES)]
        crit_score = py_rng.randint(38, 92)
        if crit_score >= 80:
            crit_level = "Critical"
        elif crit_score >= 65:
            crit_level = "High"
        elif crit_score >= 45:
            crit_level = "Medium"
        else:
            crit_level = "Low"

        # Assign realistic required spare parts (exclude SP-001 from random primaries so M-104 owns SP-001)
        primary_cat = CATEGORIES[(i - 1) % len(CATEGORIES)]
        candidates = [p for p in parts_by_cat[primary_cat] if p != "SP-001"]
        primary_part = py_rng.choice(candidates)
        sec_part = py_rng.choice([p["part_id"] for p in spare_parts if p["part_id"] not in ("SP-001", primary_part)])

        assets.append(
            {
                "asset_id": aid,
                "name": f"{atype} #{i:02d}",
                "line": line,
                "asset_type": atype,
                "criticality_score": crit_score,
                "criticality_level": crit_level,
                "production_impact_score": min(98, max(30, crit_score + py_rng.randint(-10, 10))),
                "historical_failure_frequency": round(py_rng.uniform(0.4, 4.2), 2),
                "operating_hours": py_rng.randint(2400, 16500),
                "primary_part_id": primary_part,
                "required_part_ids": [primary_part, sec_part],
            }
        )

    return assets


def _generate_sensor_observations(
    assets: List[Dict], anchor_date: datetime, rng: np.random.Generator
) -> pd.DataFrame:
    obs_per_asset = 30  # 25 * 30 = 750 sensor observations (>= 500 required)
    rows: List[Dict] = []

    # Assets with seeded abnormal operating conditions in recent readings
    anomalous_latest = {
        "M-104": {"temp": 96.8, "vib": 9.85, "pres": 11.4, "trend_steps": 5},
        "M-109": {"temp": 91.2, "vib": 7.90, "pres": 10.6, "trend_steps": 4},
        "M-114": {"temp": 85.4, "vib": 8.40, "pres": 8.8, "trend_steps": 3},
        "M-119": {"temp": 88.0, "vib": 6.45, "pres": 10.9, "trend_steps": 3},
    }

    for asset in assets:
        aid = asset["asset_id"]
        op_hours_end = float(asset["operating_hours"])
        fail_freq = float(asset["historical_failure_frequency"])

        # Healthy operating baseline centered around temp ~63°C, vib ~2.1 mm/s, pressure ~6.3 bar
        base_temp = float(rng.uniform(59.0, 67.0))
        base_vib = float(rng.uniform(1.5, 2.6))
        base_pres = float(rng.uniform(5.6, 6.9))

        for step in range(obs_per_asset):
            ts = (anchor_date - timedelta(hours=(obs_per_asset - 1 - step) * 8)).strftime("%Y-%m-%dT%H:%M:%S")
            op_hours = round(op_hours_end - (obs_per_asset - 1 - step) * 7.5, 1)

            temp = base_temp + float(rng.normal(0, 2.2))
            vib = max(0.3, base_vib + float(rng.normal(0, 0.35)))
            pres = max(1.0, base_pres + float(rng.normal(0, 0.35)))
            is_injected = 0

            # Inject occasional isolated historical spikes (for training diversity)
            if aid not in anomalous_latest and step == 12 and int(aid.split("-")[1]) % 6 == 0:
                temp += 21.0
                vib += 4.8
                is_injected = 1

            # Inject progressive degradation on seeded anomalous assets
            if aid in anomalous_latest:
                cfg = anomalous_latest[aid]
                start_step = obs_per_asset - cfg["trend_steps"]
                if step >= start_step:
                    alpha = (step - start_step + 1) / cfg["trend_steps"]
                    temp = base_temp + alpha * (cfg["temp"] - base_temp) + float(rng.normal(0, 0.4))
                    vib = base_vib + alpha * (cfg["vib"] - base_vib) + float(rng.normal(0, 0.15))
                    pres = base_pres + alpha * (cfg["pres"] - base_pres) + float(rng.normal(0, 0.15))
                    is_injected = 1
                    if step == obs_per_asset - 1:
                        # Exact deterministic final snapshot for clean demo verification
                        temp = cfg["temp"]
                        vib = cfg["vib"]
                        pres = cfg["pres"]

            rows.append(
                {
                    "timestamp": ts,
                    "asset_id": aid,
                    "temperature": round(float(temp), 2),
                    "vibration": round(float(vib), 2),
                    "pressure": round(float(pres), 2),
                    "operating_hours": op_hours,
                    "historical_failure_frequency": fail_freq,
                    "is_injected_anomaly": is_injected,
                }
            )

    return pd.DataFrame(rows)


def _generate_work_orders(
    assets: List[Dict], spare_parts: List[Dict], anchor_date: datetime, py_rng: random.Random
) -> List[Dict]:
    part_map = {p["part_id"]: p for p in spare_parts}
    work_orders: List[Dict] = []

    # WO-2001: Seeded critical work order for M-104 requiring SP-001
    work_orders.append(
        {
            "work_order_id": "WO-2001",
            "asset_id": "M-104",
            "title": "Spindle Bearing Replacement & Vibration Rebalance",
            "description": (
                "High-frequency spindle vibration (9.85 mm/s) and thermal excursion (96.8°C) "
                "detected on CNC Spindle Drive Unit #4. Replace primary ceramic bearing SP-001 "
                "and inspect lubrication seal."
            ),
            "work_type": "Corrective",
            "urgency": "Emergency",
            "status": "Pending",
            "required_parts": [
                {"part_id": "SP-001", "quantity": 4},
                {"part_id": "SP-042", "quantity": 2},
            ],
            "estimated_downtime_hours": 8.5,
            "created_at": (anchor_date - timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%S"),
            "due_date": (anchor_date + timedelta(days=1)).strftime("%Y-%m-%d"),
        }
    )

    task_titles = [
        ("Hydraulic Pressure Manifold Overhaul", "Corrective"),
        ("Bearing Housing Thermal Inspection & Repack", "Predictive"),
        ("Coolant Pump Mechanical Seal Replacement", "Corrective"),
        ("Drive Belt Tension Calibration & Replacement", "Preventive"),
        ("Vibration Sensor Recalibration & Harness Check", "Predictive"),
        ("Cabinet Cooling Blower Filter Service", "Preventive"),
        ("Servo Contactor & Relay Preventive Swap", "Preventive"),
    ]

    # Generate 54 more work orders -> 55 total (>= 50 required)
    for idx in range(2, 56):
        wo_id = f"WO-{2000 + idx}"
        asset = assets[(idx - 2) % len(assets)]
        # Keep M-104 focused on WO-2001 + 1 preventive completed job
        if asset["asset_id"] == "M-104" and idx > 10:
            asset = assets[(idx + 3) % len(assets)]

        title_tpl, wtype = task_titles[idx % len(task_titles)]
        if asset["asset_id"] in ("M-109", "M-114", "M-119") and idx <= 6:
            urgency = "High"
            wtype = "Predictive"
            status = "Pending"
        elif idx <= 36:
            urgency = py_rng.choice(["High", "Medium", "Medium", "Low"])
            status = py_rng.choice(["Pending", "Pending", "In Progress", "Scheduled"])
        else:
            urgency = py_rng.choice(["Medium", "Low"])
            status = "Completed"

        req_parts = [{"part_id": asset["primary_part_id"], "quantity": py_rng.randint(1, 3)}]
        if len(asset["required_part_ids"]) > 1 and idx % 2 == 0:
            req_parts.append({"part_id": asset["required_part_ids"][1], "quantity": py_rng.randint(1, 2)})

        # Verify all referenced parts exist
        req_parts = [rp for rp in req_parts if rp["part_id"] in part_map]

        work_orders.append(
            {
                "work_order_id": wo_id,
                "asset_id": asset["asset_id"],
                "title": f"{title_tpl} ({asset['asset_id']})",
                "description": f"Scheduled {wtype.lower()} maintenance intervention for {asset['name']} on {asset['line']}.",
                "work_type": wtype,
                "urgency": urgency,
                "status": status,
                "required_parts": req_parts,
                "estimated_downtime_hours": round(py_rng.uniform(1.5, 6.5), 1),
                "created_at": (anchor_date - timedelta(days=py_rng.randint(1, 25))).strftime("%Y-%m-%dT%H:%M:%S"),
                "due_date": (anchor_date + timedelta(days=py_rng.randint(1, 14))).strftime("%Y-%m-%d"),
            }
        )

    return work_orders


def load_all_datasets() -> Tuple[List[Dict], List[Dict], List[Dict], pd.DataFrame, pd.DataFrame, List[Dict]]:
    """Load all datasets from disk, generating them first if absent."""
    paths = ensure_datasets(force=False)
    suppliers = json.loads(paths["suppliers"].read_text(encoding="utf-8"))
    spare_parts = json.loads(paths["spare_parts"].read_text(encoding="utf-8"))
    assets = json.loads(paths["assets"].read_text(encoding="utf-8"))
    consumption_df = pd.read_csv(paths["consumption"])
    sensors_df = pd.read_csv(paths["sensors"])
    work_orders = json.loads(paths["work_orders"].read_text(encoding="utf-8"))
    return suppliers, spare_parts, assets, consumption_df, sensors_df, work_orders


def save_work_orders(work_orders: List[Dict]) -> None:
    """Persist updated maintenance work orders to JSON."""
    path = DATASETS_DIR / "work_orders.json"
    path.write_text(json.dumps(work_orders, indent=2), encoding="utf-8")
