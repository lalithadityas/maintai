<div align="center">

<img src="frontend/public/maintai-logo.png" alt="MaintAI Logo" width="88" />

# MaintAI

### Anticipate spare-part shortages before machine downtime cascades.

An AI-powered spare-parts demand forecasting, equipment anomaly detection, and maintenance prioritization platform built with **FastAPI**, **Scikit-learn**, and **React**.

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Scikit-learn](https://img.shields.io/badge/Scikit--learn-Random%20Forest%20%26%20Isolation%20Forest-F7931E?style=flat-square&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[Repository](https://github.com/lalithadityas/maintai) · [Application Preview](#application-preview) · [Architecture](#system-architecture) · [Frontend Docs](frontend/README.md) · [Backend & ML Docs](ml-service/README.md) · [Quick Start](#quick-start)

</div>

---

## Documentation Map

| Guide | Covers |
| :--- | :--- |
| **`README.md`** *(this file)* | Complete A–Z project overview, screenshots, architecture, ML summary, datasets, API map, demo scenario, and quick start |
| **[`frontend/README.md`](frontend/README.md)** | React + Vite setup, routes, components, styling/theme notes, environment variables, scripts, and Vercel SPA deployment |
| **[`ml-service/README.md`](ml-service/README.md)** | FastAPI setup, Python dependencies, ML pipelines, decision engines, attachment processing, REST payloads, unit tests, and smoke checks |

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
4. **Scenario Simulation & Python AI Copilot** let operators test supply-chain delays live and query plant status (plus uploaded TXT/MD/CSV/PDF/image attachments) without external LLM API keys.

---

## Key Features & Modules

| Module | Route | Capabilities |
| :--- | :--- | :--- |
| **Landing Page** | `/` | Atmospheric hero, hardcoded static highlights band (renders instantly even when the backend sleeps), interactive FAQ-grounded Copilot preview, Decision Loop cards, ML Model scorecards, and module directory |
| **Operations Dashboard** | `/dashboard` | Executive KPIs, `RandomForestRegressor` 7/14/30d forecast chart, tabbed inventory watchlist, maintenance priority queue, restock sparkline, and critical alerts |
| **Machines Registry** | `/machines` | Searchable fleet of 25 industrial assets with 30-observation temperature/vibration trend charts, linked spare parts, and active work orders |
| **Anomaly Detection** | `/anomaly-detection` | Live `IsolationForest` telemetry probe, fleet anomaly score distribution, flagged asset signals, and model evaluation metrics |
| **Alerts Center** | `/alerts` | Unified live alert stream across equipment anomalies, parts-blocked work orders, and spare shortages with severity/type filters and acknowledge toggles |
| **Inventory Intelligence** | `/inventory` | Filterable 105-SKU catalog computing Reorder Points, recommended order quantities, coverage days, shortage classifications, and formula explanations |
| **Maintenance Priorities** | `/maintenance` | Configurable weighted priority scoring combining anomaly scores, failure history, criticality, production impact, urgency, and persistent work-order status updates |
| **AI Copilot** | `/copilot` | Deterministic context-aware Python assistant with streaming chat UI, natural questions, shorthand IDs (`m104`, `sp1`), fuzzy matching, and multipart file attachments |
| **What-If Simulator** | `/simulator` | Live sliders for supplier lead-time deltas, demand shifts, and inventory changes recalculating shortages, reorder costs, and blocked work orders |

---

## Application Preview

Screenshots captured from the running MaintAI application are stored under [`assets/`](assets/):

### Landing Page
![MaintAI Landing Page](assets/V3-Landing-Page.png)

### Operations Dashboard (`/dashboard`)
![MaintAI Operations Dashboard](assets/Dashboard.png)

### Machines Registry (`/machines`) & Anomaly Detection (`/anomaly-detection`)
| Machines Registry | Anomaly Detection |
| :---: | :---: |
| ![MaintAI Machines Registry](assets/Machines.png) | ![MaintAI Anomaly Detection](assets/Anomaly-Detection.png) |

### Alerts Center (`/alerts`) & Inventory Intelligence (`/inventory`)
| Alerts Center | Inventory Intelligence |
| :---: | :---: |
| ![MaintAI Alerts Center](assets/Alerts.png) | ![MaintAI Inventory Intelligence](assets/Inventory.png) |

### Maintenance Priorities (`/maintenance`) & What-If Simulator (`/simulator`)
| Maintenance Priorities | What-If Simulator |
| :---: | :---: |
| ![MaintAI Maintenance Priorities](assets/Maintainance.png) | ![MaintAI What-If Simulator](assets/WhatIf-Simulator.png) |

### AI Copilot (`/copilot`)
![MaintAI AI Copilot](assets/AICopilot.png)

---

## System Architecture

```mermaid
flowchart LR
    DATA["Synthetic Industrial Data<br/>15 Suppliers · 105 Parts · 25 Assets<br/>38,325 Demand Rows · 750 Sensor Rows · 55 WOs"] --> PROC["Feature Engineering<br/>Lags 1/7/14 · Rolling Means 7/14<br/>StandardScaler · Chronological Split"]

    PROC --> RF["ML Pipeline 1: Demand Forecasting<br/>RandomForestRegressor"]
    PROC --> ISO["ML Pipeline 2: Anomaly Detection<br/>IsolationForest"]

    RF --> INV["Inventory Engine<br/>ROP · Order Qty · Shortage Class"]
    ISO --> MAINT["Maintenance Engine<br/>Weighted Risk · Parts-Aware WO Rank"]

    INV & MAINT --> SIM["What-If Scenario Simulator<br/>Lead-Time · Demand · Stock Shocks"]
    INV & MAINT & SIM --> COP["Deterministic Python AI Copilot<br/>Intent Router + Attachment Parsing"]

    RF & ISO & INV & MAINT & SIM & COP --> API["FastAPI REST Backend<br/>15 Endpoints under /api · Pydantic"]
    API -->|Axios JSON / Multipart HTTP| FE["React + Vite Frontend<br/>9 Pages · Recharts · Tailwind CSS 4"]
    FE --> OPS["Operational Insights<br/>Reorder Plans · Triage · Alerts"]
```

---

## Technology Stack

| Layer | Technologies | Source |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 6, React Router 7, Tailwind CSS 4, Recharts, Lucide React, Axios | [`frontend/package.json`](frontend/package.json) |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic, python-multipart | [`ml-service/requirements.txt`](ml-service/requirements.txt) |
| **Machine Learning** | Scikit-learn (`RandomForestRegressor`, `IsolationForest`, `StandardScaler`), Joblib | [`ml-service/requirements.txt`](ml-service/requirements.txt) |
| **Data & Documents** | Pandas, NumPy, PyPDF, Pillow, PyTesseract (optional local OCR) | [`ml-service/requirements.txt`](ml-service/requirements.txt) |
| **Persistence** | Local CSV & JSON files + auto-generated `.joblib` model bundles | [`ml-service/app/data_generator.py`](ml-service/app/data_generator.py) |
| **Hosting / Routing** | Vercel SPA rewrite config (`frontend/vercel.json`) + configurable CORS (`ALLOWED_ORIGINS`) | [`frontend/vercel.json`](frontend/vercel.json), [`ml-service/app/main.py`](ml-service/app/main.py) |

---

## Machine Learning Summary

Full implementation details, hyperparameters, and evaluation scripts live in [`ml-service/README.md`](ml-service/README.md).

### 1. Spare Parts Demand Forecasting (`RandomForestRegressor`)
- Chronological 80/20 split (`29,190` train / `7,665` test rows; leakage-free shifted lag/rolling features).
- **Test Performance vs. 7-Day Moving Average Baseline:**

| Model | MAE | RMSE | Notes |
| :--- | :---: | :---: | :--- |
| **RandomForestRegressor** | **1.0921** | **1.4332** | `120` trees, `max_depth=12`, `min_samples_leaf=3` |
| **7-Day Moving Average Baseline** | `1.1765` | `1.5311` | `rolling_mean_7` naive baseline |
| **Relative Improvement** | **+7.17%** | **+6.39%** | Evaluated on `7,665` chronological test observations |

### 2. Equipment Anomaly Detection (`IsolationForest`)
- Fitted on `732` normal operating baseline rows (`temperature`, `vibration`, `pressure`, `operating_hours`, `historical_failure_frequency`) and normalized to `[0, 100]`.
- **Observed Metrics (`750` total observations, `18` injected anomalies):** Recall = **`1.0`**, Precision = **`0.375`**, F1 = **`0.5455`**, Normal FPR = **`0.041`** *(measured in-sample on the normal fit set — not an RUL predictor)*.

---

## Dataset Overview

All data in `ml-service/datasets/` is **synthetically generated** with deterministic seed `42` for demonstration and experimentation — not production plant deployment.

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
├── README.md                           # Main project documentation (A–Z)
├── assets/                             # Application screenshots used in documentation
│   ├── V3-Landing-Page.png
│   ├── Dashboard.png
│   ├── Machines.png
│   ├── Anomaly-Detection.png
│   ├── Alerts.png
│   ├── Inventory.png
│   ├── Maintainance.png
│   ├── AICopilot.png
│   └── WhatIf-Simulator.png
├── frontend/                           # React 18 + Vite 6 + Tailwind CSS 4 web app
│   ├── README.md                       # Frontend-specific guide
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   ├── vite.config.js
│   ├── public/
│   └── src/
└── ml-service/                         # FastAPI + Scikit-learn ML & decision backend
    ├── README.md                       # Backend & ML-specific guide
    ├── requirements.txt
    ├── app/
    ├── artifacts/                      # Auto-generated .joblib bundles (gitignored)
    ├── datasets/                       # Synthetic JSON & CSV datasets
    └── tests/                          # Unit tests (attachment processing)
```

---

## API Overview

Interactive Swagger UI is served at **`http://127.0.0.1:8000/docs`**. Full request/response schemas and sample JSON payloads are documented in [`ml-service/README.md`](ml-service/README.md).

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Root service metadata and docs pointer |
| `GET` | `/api/health` | Service status, loaded models, and dataset counts |
| `GET` | `/api/dashboard` | KPIs, `SP-001` forecast, watchlist, alerts, and queues |
| `GET` | `/api/inventory` | Filterable 105-SKU inventory (`category`, `classification`, `search`) |
| `GET` | `/api/inventory/recommendations` | Reorder recommendations (`only_reorder` flag) |
| `GET` | `/api/assets` | All 25 assets with latest telemetry and anomaly scores |
| `GET` | `/api/assets/{asset_id}/history` | Latest 30 sensor observations for a machine |
| `GET` | `/api/alerts` | Unified plant alerts (`severity`, `alert_type` filters) |
| `GET` | `/api/maintenance` | Asset risk profiles and prioritized work orders |
| `GET` | `/api/maintenance/priorities` | Ranked maintenance queue and weight configuration |
| `PATCH` | `/api/maintenance/{work_order_id}/status` | Persist work-order status updates |
| `GET` | `/api/models/metrics` | Training/evaluation metrics and artifact paths |
| `POST` | `/api/forecast` | Recursive 7/14/30-day demand forecast |
| `POST` | `/api/anomaly-detection` | Real-time `IsolationForest` telemetry scoring |
| `POST` | `/api/simulate` | Live What-If shock recalculation |
| `POST` | `/api/copilot` | Context-aware Python AI Copilot (`multipart/form-data` with optional files) |

---

## Quick Start

### Prerequisites
- **Python 3.12**
- **Node.js 20+** and **npm**
- **Git**

### 1. Clone the repository
```powershell
git clone https://github.com/lalithadityas/maintai.git
cd maintai
```

### 2. Start the FastAPI backend (`ml-service`)
```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```
- API: `http://127.0.0.1:8000` · Swagger Docs: `http://127.0.0.1:8000/docs`
- See [`ml-service/README.md`](ml-service/README.md) for cold-start artifact generation, CORS config, and optional Tesseract OCR setup.

### 3. Start the React frontend (`frontend`)
In a second PowerShell terminal from the repository root:
```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```
- App: `http://127.0.0.1:5173`
- See [`frontend/README.md`](frontend/README.md) for env vars, scripts, and Windows PowerShell notes.

---

## Testing & Validation

- **Backend unit tests (`ml-service`):**
  ```powershell
  cd ml-service
  .\.venv\Scripts\python.exe -m unittest discover -s tests
  ```
- **Frontend production build (`frontend`):**
  ```powershell
  cd frontend
  npm.cmd run build
  ```
- **Live API smoke script:** Included in [`ml-service/README.md`](ml-service/README.md#testing--validation).

---

## Demonstration Workflow

A deterministic critical scenario links **Machine `M-104`**, **Spare Part `SP-001`**, **Supplier `SUP-01`**, and **Work Order `WO-2001`**:

1. **Detect Anomaly (`/anomaly-detection`, `/machines`):** `M-104` (*CNC Spindle Drive Unit #4*) reports `temperature = 96.8°C`, `vibration = 9.85 mm/s`, and `pressure = 11.4 bar`. `IsolationForest` scores it **`97.5/100`** (`Critical`).
2. **Prioritize Maintenance (`/maintenance`):** Emergency work order `WO-2001` ranks **Priority `100.0/100`** (`Critical`) and **`Shortage - Blocking`** (requires `4` units of `SP-001`, only `3` available).
3. **Forecast Demand & Reorder (`/inventory`):** `SP-001` (*Heavy-Duty Ceramic Motor Bearing 6312*, `SUP-01`, `14`-day lead time) projects `22.1` units over 7 days (`43.94` over 14 days), triggering an immediate reorder recommendation.
4. **Query the Copilot (`/copilot`):** Ask *"Explain why machine M-104 is critical."* or shorthand `m104` / `sp1 30d` — or upload a `.txt`, `.md`, `.csv`, `.pdf`, or image file.
5. **Simulate Lead-Time Shock (`/simulator`):** Trigger **`+7d Lead Time Demo`** to watch `POST /api/simulate` recalculate all 105 SKUs and 55 work orders live.

---

## Security & Limitations

- **Synthetic Data Only:** Datasets are generated for demonstration and do not reflect real plant telemetry, vendor pricing, or maintenance history.
- **Client-Side Env Vars:** `frontend/.env.example` contains only `VITE_API_BASE_URL`; Vite bundles all `VITE_*` variables into browser JS, so never place secrets there.
- **Excluded Artifacts:** `.joblib` models, `.venv/`, `node_modules/`, and `.env` are gitignored.
- **Evaluation Constraints:** `IsolationForest` normal FPR (`0.041`) is measured in-sample on the normal training set rather than a held-out normal split.
- **Deterministic Copilot:** Uses rule-based intent routing, entity extraction, and keyword search over extracted attachment text — not a generative LLM. Uploaded files are processed in memory and not persisted.
- **Single-Node Persistence:** Work-order status updates write directly to `ml-service/datasets/work_orders.json` without multi-user locking or database transactions.

---

## Roadmap

- [ ] Replace JSON/CSV persistence with PostgreSQL and SQLAlchemy migrations
- [ ] Ingest live PLC/SCADA sensor streams and CMMS/ERP work-order feeds
- [ ] Expand automated `pytest` and frontend integration test coverage in CI
- [ ] Add probabilistic forecast intervals and seasonal exogenous covariates
- [ ] Implement a pluggable LLM provider interface for optional Copilot synthesis
- [ ] Add model drift monitoring, scheduled retraining, and cloud observability

---

## Contributing & License

Contributions are welcome via feature branches and pull requests:
1. Fork the repository and branch from `main`.
2. Verify `npm.cmd run build`, backend unit tests, and affected API endpoints before opening a PR.

**License:** No `LICENSE` file is currently specified in this repository. All rights remain with the repository owner unless a license is added.

---

<div align="center">

**Built with Python, Machine Learning, and React.**

[github.com/lalithadityas/maintai](https://github.com/lalithadityas/maintai) · [Frontend Guide](frontend/README.md) · [Backend & ML Guide](ml-service/README.md)

</div>
