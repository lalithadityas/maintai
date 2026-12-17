<div align="center">

<img src="frontend/public/maintai-logo.png" alt="MaintAI Logo" width="88" />

# MaintAI

### Predict smarter. Maintain proactively. Optimize inventory.

An AI-powered spare-parts demand forecasting, equipment anomaly detection, and maintenance prioritization platform built with **FastAPI**, **Scikit-learn**, and **React**.

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Scikit-learn](https://img.shields.io/badge/Scikit--learn-Random%20Forest%20%26%20Isolation%20Forest-F7931E?style=flat-square&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[Repository](https://github.com/lalithadityas/maintai) · [Architecture](#system-architecture) · [ML Methodology](#machine-learning-methodology) · [API Reference](#api-documentation) · [Local Setup](#installation-and-local-setup)

</div>

---

## Project Overview

Manufacturing facilities face a constant operational tension between **spare-parts availability** and **inventory carrying costs**:

- When critical spare parts run out unexpectedly, high-priority equipment repairs stall and production lines suffer unplanned downtime.
- Conversely, overstocking low-priority spares ties up working capital and warehouse capacity.
- Traditional planning relies on static historical averages and manual spreadsheets that fail to connect live machine health with supplier lead times and upcoming work orders.

**MaintAI** unifies machine learning predictions and deterministic operational decision engines into one coherent workflow:

1. **Demand Forecasting (`RandomForestRegressor`)** predicts upcoming spare-part consumption across 7-, 14-, and 30-day horizons.
2. **Equipment Anomaly Detection (`IsolationForest`)** flags machines operating outside healthy multivariate sensor baselines.
3. **Decision Engines** combine ML forecasts, supplier lead times, safety stocks, incoming orders, and asset risk scores to calculate exact reorder quantities and rank maintenance work orders.
4. **Scenario Simulation & Python AI Copilot** let operators test supply-chain delays live and query plant status in natural language without external LLM API keys.

---

## Key Features

| Module | Route | Capabilities Implemented |
| :--- | :--- | :--- |
| **Public Overview** | `/` | Live backend-connected landing page showcasing ML metrics, interconnected decision loop, and interactive Copilot preview |
| **Operations Dashboard** | `/dashboard` | Executive KPIs, `RandomForestRegressor` 7/14/30d forecast chart, tabbed inventory watchlist, maintenance priority queue, restock sparkline, and critical alerts |
| **Machines Registry** | `/machines` | Searchable fleet of 25 industrial assets with 30-observation temperature/vibration trend charts, linked spare parts, and active work orders |
| **Anomaly Detection** | `/anomaly-detection` | Live `IsolationForest` telemetry probe, fleet anomaly score distribution, flagged asset signals, and model evaluation metrics |
| **Alerts Center** | `/alerts` | Unified live alert stream across equipment anomalies, parts-blocked work orders, and spare shortages with severity/type filters and acknowledge toggles |
| **Inventory Intelligence** | `/inventory` | Filterable 105-SKU catalog computing Reorder Points, recommended order quantities, coverage days, shortage classifications, and formula explanations |
| **Maintenance Priorities** | `/maintenance` | Configurable weighted priority scoring combining anomaly scores, failure history, criticality, production impact, urgency, and persistent work-order status updates |
| **AI Copilot** | `/copilot` | Deterministic context-aware Python assistant with streaming chat UI supporting natural questions, 1-character queries (`?`), shorthand IDs (`m104`, `sp1`), and fuzzy matching |
| **What-If Simulator** | `/simulator` | Live sliders for supplier lead-time deltas, demand shifts, and inventory changes recalculating shortages, reorder costs, and blocked work orders |

---

## Screenshots and Application Preview

> **Adding Screenshots:** Capture PNG screenshots from your running local instance (`http://127.0.0.1:5173`) and save them under `docs/screenshots/` using the filenames below, then replace the placeholder cells with `![Label](docs/screenshots/<filename>.png)`.

| View | Planned Preview | Route |
| :--- | :--- | :--- |
| **Operations Dashboard** | *Placeholder — add `docs/screenshots/dashboard.png` (KPIs, ML forecast chart, watchlist, alerts)* | `/dashboard` |
| **Inventory Intelligence** | *Placeholder — add `docs/screenshots/inventory.png` (105-SKU table, ROP math, part forecast curve)* | `/inventory` |
| **Maintenance Priorities** | *Placeholder — add `docs/screenshots/maintenance.png` (Ranked work orders, parts availability, status updates)* | `/maintenance` |
| **Machine Monitoring** | *Placeholder — add `docs/screenshots/machines.png` (25-asset registry, 30-step sensor trends)* | `/machines` |
| **AI Copilot** | *Placeholder — add `docs/screenshots/copilot.png` (Streaming conversational UI grounded in live data)* | `/copilot` |
| **What-If Simulator** | *Placeholder — add `docs/screenshots/simulator.png` (Before/after lead-time & demand shock comparisons)* | `/simulator` |

---

## System Architecture

```mermaid
flowchart LR
    DATA["Synthetic Industrial Data<br/>Suppliers · Spare Parts · Assets<br/>38,325 Demand Rows · 750 Sensor Rows · 55 WOs"] --> PROC["Data Processing & Feature Engineering<br/>Lags 1/7/14 · Rolling Means 7/14<br/>StandardScaler · Chronological Split"]

    PROC --> RF["ML Pipeline 1: Demand Forecasting<br/>RandomForestRegressor"]
    PROC --> ISO["ML Pipeline 2: Anomaly Detection<br/>IsolationForest"]

    RF --> INV["Inventory Engine<br/>ROP · Order Qty · Shortage Class"]
    ISO --> MAINT["Maintenance Engine<br/>Weighted Risk · Parts-Aware WO Rank"]

    INV & MAINT --> SIM["What-If Scenario Simulator<br/>Lead-Time · Demand · Stock Shocks"]
    INV & MAINT & SIM --> COP["Deterministic Python AI Copilot<br/>Entity Extraction · Intent Router"]

    RF & ISO & INV & MAINT & SIM & COP --> API["FastAPI REST Backend<br/>15 Endpoints · Pydantic Validation"]
    API -->|Axios JSON over HTTP| FE["React + Vite Frontend<br/>9 Pages · Recharts · Tailwind CSS"]
    FE --> OPS["Operational Insights<br/>Reorder Plans · Triage · Alerts"]
```

---

## Technology Stack

| Layer | Technologies | Verified Source |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 6, React Router 7, Tailwind CSS 4, Recharts, Lucide React, Axios | `frontend/package.json` |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic | `ml-service/requirements.txt` |
| **Machine Learning** | Scikit-learn (`RandomForestRegressor`, `IsolationForest`, `StandardScaler`), Joblib | `ml-service/requirements.txt` |
| **Data Processing** | Pandas, NumPy | `ml-service/requirements.txt` |
| **Persistence** | Local CSV & JSON files + Joblib `.joblib` model bundles | `ml-service/app/data_generator.py` |
| **Development** | Git, GitHub, REST APIs, OpenAPI / Swagger (`/docs`) | `ml-service/app/main.py` |

---

## Machine Learning Methodology

### 1. Spare Parts Demand Forecasting (`RandomForestRegressor`)

- **Implementation:** `ml-service/app/models/demand_forecaster.py`
- **Objective:** Predict daily spare-part consumption across **7-day**, **14-day**, and **30-day** horizons using recursive multi-step forecasting.
- **Engineered Features:** `lag_1`, `lag_7`, `lag_14`, `rolling_mean_7` (`shift(1).rolling(7).mean()`), `rolling_mean_14` (`shift(1).rolling(14).mean()`), `day_of_week`, `production_activity`, `category_code`, and `part_train_mean`.
- **Leakage Prevention & Split:** Consumption records are sorted chronologically and split 80/20 by date (`split_date = 2026-10-03`, yielding `29,190` training rows and `7,665` test rows). Per-part mean (`part_train_mean`) is computed strictly on the training split, and lag/rolling features use `shift(1)` so only prior days inform each target.
- **Evaluation vs. Baseline (Chronological Test Set):**

| Model | MAE | RMSE | Notes |
| :--- | :---: | :---: | :--- |
| **RandomForestRegressor** | **1.0921** | **1.4332** | `120` trees, `max_depth=12`, `min_samples_leaf=3` |
| **7-Day Moving Average Baseline** | `1.1765` | `1.5311` | `rolling_mean_7` naive baseline |
| **Relative Improvement** | **+7.17%** | **+6.39%** | Evaluated on `7,665` chronological test observations |

### 2. Equipment Anomaly Detection (`IsolationForest`)

- **Implementation:** `ml-service/app/models/anomaly_detector.py`
- **Inputs:** `temperature`, `vibration`, `pressure`, `operating_hours`, and `historical_failure_frequency`.
- **Pipeline:** `StandardScaler` followed by `IsolationForest(n_estimators=160, contamination=0.04, random_state=42)` fitted exclusively on normal operating rows (`732` observations where `is_injected_anomaly == 0`).
- **Score Normalization:** `IsolationForest.decision_function(X)` is min-max scaled onto `[0, 100]` using the 95th percentile of healthy baseline scores (`0`) and the 1st percentile of anomalous calibration scores (`100`). Abnormal signals (`High vibration`, `Abnormal temperature`, `Elevated pressure`, etc.) are attributed by comparing readings against healthy baseline mean/standard-deviation thresholds.
- **Observed Metrics & Evaluation Limitation:**
  - Across `750` total sensor observations (`732` normal + `18` injected anomalies): **Recall = `1.0`**, **Precision = `0.375`**, **F1 = `0.5455`**, **Normal False-Positive Rate = `0.041`**.
  - **Methodology Disclosure:** The `18` injected anomalies were unseen during `fit()`, whereas the `0.041` normal false-positive rate is measured **in-sample** on the same `732` normal observations used to fit `StandardScaler` and `IsolationForest` (reflecting `contamination=0.04`). No separate held-out normal test split is used.
  - **Interpretation Scope:** Anomaly scores detect statistically unusual operating conditions relative to healthy baselines. They are **not** failure probabilities or exact remaining-useful-life (RUL) predictions.

---

## Dataset Overview

All data in `ml-service/datasets/` is **synthetically generated** with a deterministic seed (`42`) in `ml-service/app/data_generator.py` for demonstration and experimentation—not production plant deployment.

| File | Records | Description |
| :--- | :---: | :--- |
| `suppliers.json` | **15** | Vendor regions, lead times (`3–14` days), reliability, and on-time rates |
| `spare_parts.json` | **105** | SKUs across 7 categories (`15` per category) with stock, reserved, on-order, and safety-stock levels |
| `assets.json` | **25** | Monitored machines (`M-101`–`M-125`) with criticality, production impact, and required spare parts |
| `consumption_history.csv` | **38,325** | 365 daily consumption rows × 105 spare parts with seasonality, activity, and maintenance spikes |
| `sensor_observations.csv` | **750** | 30 readings × 25 assets across 5 telemetry/failure features (`18` injected abnormal rows) |
| `work_orders.json` | **55** | Maintenance jobs (`WO-2001`–`WO-2055`) linked to assets and required spare parts |

---

## Project Structure

```text
maintai/
├── .gitignore
├── README.md
├── ml-service/
│   ├── requirements.txt                # Python dependencies
│   ├── app/
│   │   ├── main.py                     # FastAPI application, CORS, startup lifespan
│   │   ├── data_generator.py           # Synthetic dataset generator & JSON/CSV loaders
│   │   ├── schemas.py                  # Pydantic request/response schemas
│   │   ├── api/routes.py               # 15 REST endpoints under /api
│   │   ├── models/
│   │   │   ├── demand_forecaster.py    # RandomForestRegressor training & recursive forecasting
│   │   │   └── anomaly_detector.py     # IsolationForest training & score normalization
│   │   └── services/
│   │       ├── inventory_engine.py     # ROP, recommended order qty & shortage logic
│   │       ├── maintenance_engine.py   # Weighted asset risk & WO priority ranking
│   │       ├── scenario_engine.py      # What-if supply/demand simulation engine
│   │       └── ai_assistant.py         # Deterministic context-aware Python Copilot
│   ├── artifacts/                      # Auto-generated .joblib model files (gitignored)
│   └── datasets/                       # Generated synthetic CSV & JSON datasets
└── frontend/
    ├── .env.example                    # Safe environment variable template
    ├── index.html                      # Fonts & favicon entry
    ├── package.json                    # Vite + React dependencies
    ├── vite.config.js
    ├── public/
    │   ├── favicon.png
    │   └── maintai-logo.png
    └── src/
        ├── App.jsx                     # React Router routes
        ├── main.jsx
        ├── index.css
        ├── services/api.js             # Axios client configured via VITE_API_BASE_URL
        ├── components/                 # Layout, StatusBadge, ErrorBanner
        └── pages/                      # LandingPage, CommandCenter, Machines, AnomalyDetection,
                                        # Alerts, InventoryIntelligence, MaintenancePriorities,
                                        # AiCopilot, WhatIfSimulator
```

---

## API Documentation

Interactive Swagger UI is available at **`http://127.0.0.1:8000/docs`** when the backend is running.

### Endpoints by Category

| Category | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **System** | `GET` | `/` | Root service metadata and docs pointer |
| **System** | `GET` | `/api/health` | Service status, loaded model flags, and dataset counts |
| **System** | `GET` | `/api/dashboard` | Dashboard KPIs, `SP-001` forecast, watchlist, alerts, and queues |
| **Inventory** | `GET` | `/api/inventory` | Filterable 105-SKU inventory (`category`, `classification`, `search`) |
| **Inventory** | `GET` | `/api/inventory/recommendations` | Reorder recommendations (`only_reorder` query flag) |
| **Assets & Alerts** | `GET` | `/api/assets` | All 25 assets with latest sensor telemetry and anomaly scores |
| **Assets & Alerts** | `GET` | `/api/assets/{asset_id}/history` | Latest 30 sensor observations for a machine |
| **Assets & Alerts** | `GET` | `/api/alerts` | Unified plant alerts (`severity`, `alert_type` filters) |
| **Maintenance** | `GET` | `/api/maintenance` | Asset risk profiles and prioritized work orders |
| **Maintenance** | `GET` | `/api/maintenance/priorities` | Ranked maintenance queue and configurable weights note |
| **Maintenance** | `PATCH` | `/api/maintenance/{work_order_id}/status` | Persist work-order status (`Pending`, `In Progress`, `Scheduled`, `Completed`) |
| **ML & Inference** | `GET` | `/api/models/metrics` | Training/evaluation metrics and artifact paths |
| **ML & Inference** | `POST` | `/api/forecast` | Recursive demand forecast (`7`, `14`, or `30` days) |
| **ML & Inference** | `POST` | `/api/anomaly-detection` | Real-time `IsolationForest` scoring on sensor readings |
| **Simulation & AI** | `POST` | `/api/simulate` | Live before/after recalculation under shock parameters |
| **Simulation & AI** | `POST` | `/api/copilot` | Context-aware Python Copilot response |

### Example `POST` Payloads

<details>
<summary><strong>POST /api/forecast</strong> — Demand forecasting request &amp; response</summary>

Request (`ForecastRequest`):
```json
{
  "part_id": "SP-001",
  "horizon": 7
}
```

Sample Response (`ForecastResponse` — `predictions` truncated for brevity):
```json
{
  "part_id": "SP-001",
  "part_name": "Heavy-Duty Ceramic Motor Bearing 6312",
  "category": "Motor bearings",
  "forecast_horizon": 7,
  "predictions": [
    {
      "date": "2026-12-15",
      "predicted_demand": 4.69,
      "day_of_week": 1,
      "production_activity": 1.232
    }
  ],
  "total_predicted_demand": 22.1,
  "average_daily_demand": 3.157,
  "mae": 1.6968,
  "rmse": 2.0814,
  "baseline_mae": 1.775,
  "baseline_rmse": 2.1909,
  "model_name": "RandomForestRegressor"
}
```
</details>

<details>
<summary><strong>POST /api/anomaly-detection</strong> — Sensor anomaly scoring request &amp; response</summary>

Request (`AnomalyDetectionRequest`):
```json
{
  "asset_id": "M-104",
  "temperature": 96.8,
  "vibration": 9.85,
  "pressure": 11.4,
  "operating_hours": 14820,
  "historical_failure_frequency": 5.4
}
```

Response (`AnomalyDetectionResponse`):
```json
{
  "asset_id": "M-104",
  "is_anomaly": true,
  "anomaly_score": 97.5,
  "raw_decision_score": -0.1426,
  "status": "Critical",
  "detected_signals": [
    "High vibration",
    "Abnormal temperature",
    "Elevated pressure",
    "Elevated historical failure frequency"
  ],
  "normalization_method": "Min-max scaling of IsolationForest decision_function(X) anchored between the 95th percentile of healthy baseline scores (0) and the 1st percentile of anomalous calibration scores (100), clamped to [0, 100].",
  "interpretation_note": "IsolationForest identifies statistically unusual operating conditions relative to healthy machine baselines; it is an anomaly indicator, not an exact remaining-useful-life (RUL) or deterministic failure-time prediction."
}
```
</details>

<details>
<summary><strong>POST /api/simulate</strong> &amp; <strong>POST /api/copilot</strong> — Request schemas</summary>

`POST /api/simulate` (`ScenarioSimulationRequest`):
```json
{
  "lead_time_delta_days": 7,
  "demand_increase_pct": 0.0,
  "inventory_change_pct": 0.0
}
```

`POST /api/copilot` (`CopilotRequest`):
```json
{
  "question": "Explain why machine M-104 is critical."
}
```
</details>

---

## Installation and Local Setup

### Prerequisites
- **Python 3.12** (`scikit-learn>=1.5.0,<1.7.0`, `fastapi>=0.115.0`, `pandas>=2.2.0`, `numpy>=2.0.0`)
- **Node.js 20+** and **npm**
- **Git**

### Step-by-Step Setup (Windows PowerShell)

1. **Clone the repository**
   ```powershell
   git clone https://github.com/lalithadityas/maintai.git
   cd maintai
   ```

2. **Configure and start the FastAPI backend (`ml-service`)**
   ```powershell
   cd ml-service
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
   - Backend API: `http://127.0.0.1:8000`
   - Swagger Docs: `http://127.0.0.1:8000/docs`
   - Copilot attachments support TXT, MD, CSV, and text-based PDFs. Images use local OCR and require the Tesseract executable on `PATH`; image analysis is limited to recognized text. The current rule-based Copilot searches extracted text by keyword and does not provide free-form document or visual understanding. Uploaded files are not persisted by the application.
   - **First-Startup Behavior:** `ml-service/artifacts/*.joblib` files are excluded from Git. On first launch, `app/main.py` checks `artifacts/`; if missing, it automatically trains `RandomForestRegressor` and `IsolationForest` on `datasets/` and saves both `.joblib` bundles locally (~15–20 seconds). Subsequent restarts load the saved `.joblib` files directly.

3. **Configure frontend environment and start Vite (`frontend`)**
   Open a second PowerShell terminal from the repository root:
   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm.cmd install
   npm.cmd run dev -- --host 127.0.0.1 --port 5173
   ```
   - Application URL: `http://127.0.0.1:5173`

> **Windows Note:** `.\.venv\Scripts\python.exe` and `npm.cmd` bypass PowerShell `.ps1` execution-policy restrictions. `frontend/package.json` pins `rollup` via `@rollup/wasm-node` for clean Vite builds under Windows Application Control policies.

---

## Testing and Validation

The repository does not currently include a standalone `pytest` or Vitest test suite; validation combines automated CLI/HTTP checks and manual browser verification:

### Automated Checks
- **Frontend Production Build:**
  ```powershell
  cd frontend
  npm.cmd run build
  ```
- **Backend ML & API Smoke Verification** (run while `uvicorn` is active on `127.0.0.1:8000`):
  ```powershell
  .\ml-service\.venv\Scripts\python.exe -c "
  import json, urllib.request
  def get(p): return json.loads(urllib.request.urlopen('http://127.0.0.1:8000' + p).read().decode())
  def post(p, b):
      req = urllib.request.Request('http://127.0.0.1:8000' + p, data=json.dumps(b).encode(), headers={'Content-Type': 'application/json'}, method='POST')
      return json.loads(urllib.request.urlopen(req).read().decode())
  assert get('/api/health')['status'] == 'ok'
  assert post('/api/forecast', {'part_id': 'SP-001', 'horizon': 14})['total_predicted_demand'] > 0
  assert post('/api/anomaly-detection', {'asset_id': 'M-104', 'temperature': 96.8, 'vibration': 9.85, 'pressure': 11.4, 'operating_hours': 14820, 'historical_failure_frequency': 5.4})['is_anomaly']
  assert post('/api/simulate', {'lead_time_delta_days': 7, 'demand_increase_pct': 0, 'inventory_change_pct': 0})['comparison']['critical_shortages']['delta'] > 0
  assert 'M-104' in post('/api/copilot', {'question': 'm104'})['answer']
  print('Smoke validation passed.')
  "
  ```

### Manual Verification Workflow
- Confirm `/api/maintenance/{work_order_id}/status` updates persist to `ml-service/datasets/work_orders.json` and survive page reload.
- Verify interactive Recharts visualizations, search/category filters, live IsolationForest probe, AI Copilot streaming UI, and What-If Simulator sliders in the browser.

---

## Demonstration Workflow

A deterministic critical scenario links **Machine `M-104`**, **Spare Part `SP-001`**, **Supplier `SUP-01`**, and **Work Order `WO-2001`**:

1. **Detect Anomaly (`/anomaly-detection`, `/machines`):** `M-104` (*CNC Spindle Drive Unit #4*) reports `temperature = 96.8°C`, `vibration = 9.85 mm/s`, and `pressure = 11.4 bar`. `IsolationForest` assigns an anomaly score of **`97.5/100`** (`Critical`).
2. **Prioritize Maintenance (`/maintenance`):** Emergency work order `WO-2001` rises to **Priority `100.0/100`** (`Critical`) and is marked **`Shortage - Blocking`** because it requires `4` units of `SP-001`, while only `3` are available (`6` current − `3` reserved).
3. **Forecast Demand & Reorder (`/inventory`):** `SP-001` (*Heavy-Duty Ceramic Motor Bearing 6312*) is sourced from `SUP-01` (*Apex Precision Bearings*, `14`-day lead time). `RandomForestRegressor` projects `22.1` units over 7 days (`43.94` over 14 days), yielding a Reorder Point above current stock + on-order (`2`) and triggering an immediate reorder recommendation.
4. **Query the Copilot (`/copilot`):** Ask *"Explain why machine M-104 is critical."* or shorthand `m104` / `sp1 30d` to inspect grounded telemetry, stock math, and recommended actions.
5. **Simulate Lead-Time Shock (`/simulator`):** Click **`+7d Lead Time Demo`** to watch `POST /api/simulate` recalculate all 105 SKUs live—expanding critical shortages and increasing total recommended reorder volume.

---

## Security and Limitations

- **Synthetic Data Only:** Datasets are generated for demonstration and do not reflect real plant telemetry, vendor pricing, or maintenance history.
- **Environment Variable Safety:** `frontend/.env.example` contains only `VITE_API_BASE_URL`. Because Vite bundles all `VITE_*` variables into client-side JavaScript, never store API keys or secrets in `frontend/.env`.
- **Local Artifact Generation:** `.joblib` binaries and `.venv` / `node_modules` / `.env` files are excluded via `.gitignore`.
- **Model Evaluation Constraints:** `IsolationForest` normal false-positive rate (`0.041`) is measured on the normal training set rather than a held-out normal split; real industrial deployment requires site-specific sensor calibration and out-of-sample validation.
- **Deterministic Copilot:** `ai_assistant.py` uses structured intent routing and entity extraction rather than a generative LLM; queries outside supported operational domains fall back to a general plant risk summary.
- **Single-Node Persistence:** Work-order status updates write directly to `ml-service/datasets/work_orders.json` without multi-user locking or RDBMS transactions.

---

## Roadmap

The following enhancements are **planned / potential future improvements** and are **not** currently implemented:

- [ ] Replace JSON/CSV persistence with PostgreSQL and SQLAlchemy migrations
- [ ] Ingest live PLC/SCADA sensor streams and plant CMMS/ERP work-order feeds
- [ ] Add automated `pytest` and frontend integration test suites in CI
- [ ] Expand forecasting to probabilistic intervals and seasonal exogenous covariates
- [ ] Implement `BaseCopilotProvider` adapter for optional external/local LLM synthesis
- [ ] Add model drift monitoring, scheduled retraining, and containerized cloud observability

---

## Contributing and License

Contributions are welcome via feature branches and pull requests:
1. Fork the repository and create a branch from `main`.
2. Keep frontend and backend changes modular and verify `npm.cmd run build` and FastAPI endpoint checks before opening a PR.

**License:** No `LICENSE` file is currently specified in this repository. All rights remain with the repository owner unless a license is added.

---

<div align="center">

**Built with Python, Machine Learning, and React.**

[github.com/lalithadityas/maintai](https://github.com/lalithadityas/maintai)

</div>
