# MaintAI — AI-Based Spare Parts Demand & Maintenance Prioritization Planner

**MaintAI** is an end-to-end AI decision-support platform for manufacturing maintenance and spare-parts inventory planning. It unifies trained Scikit-learn models (**RandomForestRegressor** for spare-part demand forecasting and **IsolationForest** for equipment anomaly detection) with explainable Python decision engines, an interactive What-If disruption simulator, a zero-API-key context-aware Python AI Copilot, and a responsive React + Vite web application.

---

## 1. Problem Statement & Solution Overview

### Problem Statement
Manufacturing teams frequently suffer from a costly mismatch between spare-parts availability and equipment maintenance needs:
- Critical spare parts run out unexpectedly during urgent repairs, delaying production.
- Low-priority items remain overstocked, tying up working capital.
- Traditional planning relies on static averages and manual judgment that ignore live machine health, vendor lead-time variability, and production schedules.

### Solution Overview
MaintAI connects equipment telemetry, maintenance work orders, spare-parts inventory, and supplier lead times into a single real-time operational loop:
1. **Forecasts spare-part demand** across 7-, 14-, and 30-day horizons using a chronologically trained `RandomForestRegressor`.
2. **Detects abnormal equipment operating conditions** across 25 industrial assets using `IsolationForest` trained on healthy baseline observations.
3. **Prioritizes maintenance work orders** using a configurable weighted risk model combined with work-order urgency and spare-part availability.
4. **Recommends exact reorder quantities** using ML-predicted daily demand, supplier lead times, safety stocks, reserved stock, and incoming purchase orders.
5. **Simulates supply & demand shocks** live across all SKUs and work orders.
6. **Explains every recommendation** through a context-aware Python AI Copilot with no external LLM API dependency.

---

## 2. Key Features

- **Public Editorial Overview (`/`)**: Live backend-connected landing page highlighting the ML architecture, interconnected decision loop, and interactive Copilot preview.
- **Operations Dashboard (`/dashboard`)**: Bento KPI cards, `RandomForestRegressor` 7/14/30-day demand forecast chart, tabbed inventory watchlist, maintenance priority queue, AI restock sparkline, and critical alerts.
- **Machines Registry (`/machines`)**: 25 monitored assets with search/line/health filters, 30-observation sensor trend charts (`GET /api/assets/{asset_id}/history`), linked spare-part statuses, and active work orders.
- **Anomaly Detection Lab (`/anomaly-detection`)**: Interactive `IsolationForest` inference probe (`POST /api/anomaly-detection`), fleet anomaly score distribution, and evaluation metrics.
- **Alerts Center (`/alerts`)**: Unified live feed (`GET /api/alerts`) across equipment anomalies, parts-blocked work orders, and spare-part shortages with severity/type filters and acknowledge toggles.
- **Inventory Intelligence (`/inventory`)**: Filterable 105-SKU catalog with reorder points, recommended order quantities, shortage classifications, and formula explanations.
- **Maintenance Prioritization (`/maintenance`)**: Weighted work-order priority ranking with parts-blocking indicators and persistent status updates (`PATCH /api/maintenance/{work_order_id}/status`).
- **AI Copilot (`/copilot`)**: Conversational assistant supporting full natural-language questions, 1-character queries (`?`), shorthand entity IDs (`m104`, `sp1`, `wo2001`, `sup1`), simulation expressions (`+7d`), and fuzzy typo matching.
- **What-If Simulator (`/simulator`)**: Interactive sliders for supplier lead-time shifts, demand changes, and inventory availability recalculating shortages and work-order priorities live.

---

## 3. System Architecture & Technology Stack

```mermaid
flowchart LR
    UI["React + Vite Frontend<br/>(Landing, Dashboard, Machines, Alerts,<br/>Inventory, Maintenance, Copilot, Simulator)"] -->|REST JSON / Axios| API["FastAPI Service<br/>(ml-service/app/api/routes.py)"]
    API --> ML1["RandomForestRegressor<br/>(demand_forecaster.py)"]
    API --> ML2["IsolationForest<br/>(anomaly_detector.py)"]
    API --> ENG1["Inventory Engine<br/>(inventory_engine.py)"]
    API --> ENG2["Maintenance Engine<br/>(maintenance_engine.py)"]
    API --> ENG3["Scenario Simulator<br/>(scenario_engine.py)"]
    API --> COP["Python AI Copilot<br/>(ai_assistant.py)"]
    ML1 & ML2 --> ART[("Joblib Artifacts<br/>ml-service/artifacts/")]
    ENG1 & ENG2 & ML1 & ML2 --> DATA[("Synthetic CSV/JSON Datasets<br/>ml-service/datasets/")]
```

### Technology Stack
- **Backend**: Python 3.12, FastAPI, Uvicorn, Pydantic
- **Machine Learning**: Pandas, NumPy, Scikit-learn (`RandomForestRegressor`, `IsolationForest`, `StandardScaler`), Joblib
- **Frontend**: React 18, Vite 6, Tailwind CSS v4, Recharts, Lucide React, Axios, React Router v7
- **Persistence**: Deterministic synthetic CSV/JSON datasets in `ml-service/datasets/`, persisted work-order updates in `work_orders.json`, and Joblib model artifacts in `ml-service/artifacts/` (no PostgreSQL setup required)

---

## 4. Machine Learning Models & Synthetic Dataset

### Synthetic Dataset Overview (`ml-service/app/data_generator.py`)
All datasets are synthetically generated with a deterministic seed (`42`) to ensure reproducibility across environments and preserve an interconnected demonstration scenario (`M-104` <-> `SP-001` <-> `SUP-01` <-> `WO-2001`):
- **15 Suppliers** (`suppliers.json`)
- **105 Spare Parts** across 7 categories (`spare_parts.json`)
- **25 Industrial Assets** (`assets.json`)
- **38,325 Daily Consumption Records** — 365 days × 105 parts (`consumption_history.csv`)
- **750 Sensor Observations** — 30 readings × 25 assets (`sensor_observations.csv`)
- **55 Maintenance Work Orders** (`work_orders.json`)

### Model 1: Spare Parts Demand Forecasting (`RandomForestRegressor`)
- **Implementation**: `ml-service/app/models/demand_forecaster.py`
- **Features**: `lag_1`, `lag_7`, `lag_14`, `rolling_mean_7`, `rolling_mean_14`, `day_of_week`, `production_activity`, `category_code`, and training-split `part_train_mean` (computed strictly on the training period to avoid leakage).
- **Train/Test Split**: Strict chronological 80/20 split at `2026-10-03` (`29,190` train rows / `7,665` test rows).
- **Verified Evaluation Metrics vs. Baseline**:
  - `RandomForestRegressor` Test MAE: **1.0921**, RMSE: **1.4332**
  - 7-Day Moving Average Baseline MAE: **1.1765**, RMSE: **1.5311** (**+7.17% MAE improvement**)
- **Prediction**: Recursive multi-step forecasting for **7-day**, **14-day**, and **30-day** horizons.

### Model 2: Equipment Anomaly Detection (`IsolationForest`)
- **Implementation**: `ml-service/app/models/anomaly_detector.py`
- **Features**: `temperature`, `vibration`, `pressure`, `operating_hours`, `historical_failure_frequency`.
- **Training**: `StandardScaler` + `IsolationForest` fitted primarily on `732` normal operating observations (out of `750` evaluated observations containing `18` injected anomalies).
- **Score Normalization**: Min-max scaling of `IsolationForest.decision_function(X)` anchored between the 95th percentile of healthy baseline scores (`0`) and the 1st percentile of anomalous calibration scores (`100`), clamped to `[0, 100]`.
- **Verified Evaluation Metrics**: `100%` recall (`1.0`) on injected anomalous observations, `0.375` precision, `0.5455` F1 score, `4.1%` (`0.041`) normal false-positive rate.
- **Scope Note**: `IsolationForest` detects statistically unusual operating conditions relative to healthy baselines; it is an anomaly indicator, **not** an exact remaining-useful-life (RUL) or deterministic failure-time predictor.

---

## 5. Project Directory Structure

```text
maintai/
├── .gitignore
├── README.md
├── ml-service/
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                     # FastAPI app & lifespan initialization
│   │   ├── data_generator.py           # Synthetic dataset generator & JSON/CSV loaders
│   │   ├── schemas.py                  # Pydantic request/response models
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   └── routes.py               # REST endpoints under /api
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── demand_forecaster.py    # RandomForestRegressor model & recursive forecasting
│   │   │   └── anomaly_detector.py     # IsolationForest model & score normalization
│   │   └── services/
│   │       ├── __init__.py
│   │       ├── inventory_engine.py     # Reorder point & shortage classification engine
│   │       ├── maintenance_engine.py   # Weighted risk & work-order prioritization engine
│   │       ├── scenario_engine.py      # Live what-if recalculation engine
│   │       └── ai_assistant.py         # Local context-aware Python AI Copilot
│   ├── artifacts/                      # Auto-generated .joblib artifacts (gitignored)
│   └── datasets/                       # Synthetic CSV/JSON datasets
└── frontend/
    ├── .env.example                    # Safe environment variable template
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── public/
    │   ├── favicon.png
    │   └── maintai-logo.png
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── services/api.js             # Axios API client
        ├── components/
        │   ├── ErrorBanner.jsx
        │   ├── Layout.jsx
        │   └── StatusBadge.jsx
        └── pages/
            ├── LandingPage.jsx         # Public overview (/)
            ├── CommandCenter.jsx       # Operations Dashboard (/dashboard)
            ├── Machines.jsx            # Machine registry & sensor trends (/machines)
            ├── AnomalyDetection.jsx    # IsolationForest probe & fleet scores (/anomaly-detection)
            ├── Alerts.jsx              # Unified plant alerts center (/alerts)
            ├── InventoryIntelligence.jsx # Spare-parts & forecasts (/inventory)
            ├── MaintenancePriorities.jsx # Work-order queue & status updates (/maintenance)
            ├── AiCopilot.jsx           # Streaming chat UI (/copilot)
            └── WhatIfSimulator.jsx     # Interactive scenario simulator (/simulator)
```

---

## 6. Prerequisites & Local Setup

### Prerequisites
- **Python 3.12**
- **Node.js 20+** (verified on Node `v24.14.0`) and **npm**

### Environment Variable Configuration
The frontend reads `VITE_API_BASE_URL` via Vite (`frontend/.env.example` is provided as a template):
```powershell
cd frontend
Copy-Item .env.example .env
```
> **Security Note**: Variables prefixed with `VITE_` are bundled into browser JavaScript. Never place API keys, passwords, or private tokens inside `frontend/.env`.

### Backend Setup & Startup (`ml-service`)
```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- FastAPI API: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`
- On first startup, `ml-service` loads `datasets/` (or generates them if absent) and loads/trains `demand_forecaster.joblib` and `anomaly_detector.joblib` into `ml-service/artifacts/`.

### Frontend Setup & Startup (`frontend`)
Open a second terminal:
```powershell
cd frontend
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```
- Public Landing Page: `http://127.0.0.1:5173/`
- Operations Dashboard: `http://127.0.0.1:5173/dashboard`

> **Windows PowerShell Note**: Use `npm.cmd` and `.\.venv\Scripts\python.exe` directly if PowerShell execution policy restricts `.ps1` scripts. `frontend/package.json` includes a `rollup` override to `@rollup/wasm-node` for compatibility with Windows Application Control policies.

---

## 7. API Endpoints Reference

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, loaded model flags, dataset counts |
| `GET` | `/api/dashboard` | Dashboard KPIs, `SP-001` forecast, watchlist, alerts, and queues |
| `GET` | `/api/inventory` | Filterable 105-SKU inventory with ROP, order qty, and explanations |
| `GET` | `/api/inventory/recommendations` | Actionable spare-part reorder recommendations |
| `GET` | `/api/assets` | All 25 monitored assets with latest sensor telemetry and anomaly scores |
| `GET` | `/api/assets/{asset_id}/history` | Recent 30 sensor observations for a specific machine |
| `GET` | `/api/alerts` | Unified plant alert feed (`Equipment Anomaly`, `Blocked Work Order`, `Spare Shortage`) |
| `GET` | `/api/maintenance` | Asset risk profiles and prioritized maintenance work orders |
| `GET` | `/api/maintenance/priorities` | Ranked maintenance queue and configurable weights note |
| `PATCH` | `/api/maintenance/{work_order_id}/status` | Persist work-order status updates (`Pending`, `In Progress`, `Scheduled`, `Completed`) |
| `GET` | `/api/models/metrics` | Evaluation metrics and artifact paths for both ML models |
| `POST` | `/api/forecast` | Multi-step recursive demand forecast (`7`, `14`, or `30` days) |
| `POST` | `/api/anomaly-detection` | Live `IsolationForest` scoring on custom sensor telemetry |
| `POST` | `/api/simulate` | Live What-If recalculation (lead-time, demand, inventory deltas) |
| `POST` | `/api/copilot` | Context-aware Python AI assistant grounded in live engine state |

---

## 8. Testing & Verification

### Frontend Production Build
```powershell
cd frontend
npm.cmd run build
```

### Backend ML & API Verification
Start the FastAPI service (`127.0.0.1:8000`) and verify core health, forecasting, anomaly detection, simulation, and copilot endpoints:
```powershell
.\ml-service\.venv\Scripts\python.exe -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/api/health').read().decode())"
```

---

## 9. Seeded Demonstration Scenario (`M-104` <-> `SP-001` <-> `SUP-01` <-> `WO-2001`)

1. **Anomaly Detection**: Machine `M-104` (CNC Spindle Drive Unit #4) exhibits elevated vibration (`9.85 mm/s`), temperature (`96.8°C`), and pressure (`11.4 bar`). `IsolationForest` flags `M-104` as **Critical** (`97.5/100`).
2. **Maintenance Ranking**: Work order `WO-2001` rises to **Priority 100.0/100** (`Critical`) and is flagged `Shortage - Blocking` because it requires `4` units of `SP-001` while only `3` are available (`6` current − `3` reserved).
3. **Demand Forecast & Reorder**: `RandomForestRegressor` projects elevated 14-day demand (`43.94` units) for `SP-001`. With `SUP-01`'s `14`-day lead time and safety stock of `10`, the Inventory Engine recommends ordering `49` units immediately.
4. **AI Copilot**: Queries such as *"Explain why machine M-104 is critical."* or shorthand `m104`, `sp1 30d`, `blocked`, `+7d` return grounded telemetry and recommended actions.
5. **What-If Simulator**: Increasing supplier lead time by `+7` days recalculates all 105 SKUs—increasing Critical Shortages from `10` to `24` and total reorder volume from `402` to `1,301` units.

---

## 10. Limitations & Future Improvements

- **Synthetic Datasets**: Historical demand and sensor telemetry are synthetically generated rather than ingested from live plant PLC/CMMS feeds.
- **Single-Node JSON/CSV Persistence**: Work-order updates persist locally to `ml-service/datasets/work_orders.json` without multi-user concurrency locking or external RDBMS storage.
- **Deterministic Copilot**: The Python assistant uses structured intent routing and live engine queries rather than an external generative LLM; its provider interface (`BaseCopilotProvider`) can be extended for external LLMs later.
- **Production Deployment**: Configure CORS `allow_origins` in `ml-service/app/main.py` and add SPA routing rules (`vercel.json`) before deploying publicly.
