# MaintAI Backend & ML Service (`ml-service/`)

FastAPI REST service powering **MaintAI**'s synthetic industrial datasets, `RandomForestRegressor` demand forecasting, `IsolationForest` anomaly detection, deterministic decision engines, What-If scenario simulation, and context-aware Python AI Copilot.

For the full A–Z project overview and application screenshots, see the [root `README.md`](../README.md). For the React web interface, see [`frontend/README.md`](../frontend/README.md).

---

## Tech Stack

- **Python 3.12**
- **FastAPI** (`fastapi>=0.115.0`) + **Uvicorn** (`uvicorn[standard]>=0.30.0`)
- **Pydantic** (`pydantic>=2.9.0`)
- **Scikit-learn** (`scikit-learn>=1.5.0,<1.7.0`) & **Joblib** (`joblib>=1.4.0`)
- **Pandas** (`pandas>=2.2.0`) & **NumPy** (`numpy>=2.0.0`)
- **Multipart & Attachment Processing:** `python-multipart`, `pypdf`, `Pillow`, `pytesseract` (optional local Tesseract OCR binary for image text extraction)

Dependencies are listed in [`requirements.txt`](requirements.txt).

---

## Getting Started

### Prerequisites
- **Python 3.12**
- *(Optional)* **Tesseract OCR** executable on `PATH` if you want OCR text extraction from image attachments in `POST /api/copilot`.

### Local Setup (Windows PowerShell)

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```

- **API Base URL:** `http://127.0.0.1:8000`
- **Interactive Swagger UI:** `http://127.0.0.1:8000/docs`
- **Health Check:** `http://127.0.0.1:8000/api/health`

> **Tips:**
> - Passing `--reload-dir app` avoids watching unrelated directories (like `frontend/node_modules`) during development.
> - First startup takes ~15–35 seconds while `scikit-learn`/`pandas` import and missing `.joblib` bundles train. Subsequent startups load cached artifacts from `artifacts/`.
> - If you move or copy the repository across Windows user accounts, check `.venv/pyvenv.cfg` (`home`, `executable`, `command`) or recreate `.venv`.

### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `ALLOWED_ORIGINS` | `""` | Comma-separated extra CORS origins appended to localhost dev origins (`5173`, `3000`). `https://*.vercel.app` is allowed via `allow_origin_regex` in [`app/main.py`](app/main.py). |

---

## Project Structure

```text
ml-service/
├── requirements.txt                    # Python dependencies
├── app/
│   ├── main.py                         # FastAPI app, CORS, lifespan model/data loading
│   ├── data_generator.py               # Seed-42 synthetic dataset generator & loaders
│   ├── schemas.py                      # Pydantic request/response models
│   ├── api/
│   │   └── routes.py                   # 15 REST endpoints mounted under /api
│   ├── models/
│   │   ├── demand_forecaster.py        # RandomForestRegressor training & recursive forecasting
│   │   └── anomaly_detector.py         # IsolationForest training & [0, 100] normalization
│   └── services/
│       ├── inventory_engine.py         # ROP, order qty, coverage days & shortage classification
│       ├── maintenance_engine.py       # Weighted asset risk & parts-aware WO prioritization
│       ├── scenario_engine.py          # Live What-If shock simulation engine
│       ├── ai_assistant.py             # Deterministic intent-routing Python Copilot
│       └── attachment_processing.py    # TXT/MD/CSV/PDF/image extraction & keyword search
├── artifacts/                          # Auto-generated .joblib bundles (gitignored)
│   ├── demand_forecaster.joblib
│   └── anomaly_detector.joblib
├── datasets/                           # Synthetic CSV & JSON datasets
│   ├── suppliers.json                  # 15 suppliers
│   ├── spare_parts.json                # 105 spare-part SKUs
│   ├── assets.json                     # 25 monitored assets
│   ├── consumption_history.csv         # 38,325 daily consumption rows
│   ├── sensor_observations.csv         # 750 sensor observations
│   └── work_orders.json                # 55 maintenance work orders
└── tests/
    └── test_attachment_processing.py   # unittest suite for attachment extraction & analysis
```

---

## Machine Learning Pipelines

### 1. Spare Parts Demand Forecasting (`app/models/demand_forecaster.py`)
- **Algorithm:** `RandomForestRegressor` (`120` trees, `max_depth=12`, `min_samples_leaf=3`)
- **Features:** `lag_1`, `lag_7`, `lag_14`, `rolling_mean_7`, `rolling_mean_14` (all strictly shifted via `shift(1)`), `day_of_week`, `production_activity`, `category_code`, and training-only `part_train_mean`.
- **Split:** Strict chronological 80/20 split (`29,190` train / `7,665` test rows; `split_date = 2026-10-03`).
- **Evaluation:** **MAE `1.0921`** vs `1.1765` 7-day moving average baseline (**`+7.17%`**); **RMSE `1.4332`** vs `1.5311` (**`+6.39%`**).
- **Horizons:** Recursive multi-step forecasting for `7`, `14`, and `30` days.

### 2. Equipment Anomaly Detection (`app/models/anomaly_detector.py`)
- **Algorithm:** `StandardScaler` + `IsolationForest(n_estimators=160, contamination=0.04, random_state=42)`
- **Inputs:** `temperature`, `vibration`, `pressure`, `operating_hours`, `historical_failure_frequency`.
- **Normalization:** Decision scores are min-max scaled to `[0, 100]` between the 95th percentile of healthy baseline scores (`0`) and the 1st percentile of anomalous calibration scores (`100`).
- **Evaluation (`750` rows: `732` normal + `18` injected anomalies):** Recall **`1.0`**, Precision **`0.375`**, F1 **`0.5455`**, Normal FPR **`0.041`**.
- **Disclosure:** The `0.041` normal false-positive rate is measured **in-sample** on the `732` normal fit rows rather than a separate held-out normal test split. Scores indicate unusual operating conditions, **not** failure probabilities or remaining useful life (RUL).

---

## Services & Attachment Processing

- **`inventory_engine.py`:** Computes reorder points, safety stock adjustments, coverage days, shortage classes, and recommended order quantities from 14-day ML demand projections.
- **`maintenance_engine.py`:** Scores asset risk and ranks work orders using weighted anomaly score, failure history, criticality, production impact, urgency, and spare-part availability.
- **`scenario_engine.py`:** Applies lead-time deltas, demand increases, and stock changes dynamically across all 105 SKUs and 55 work orders without mutating disk datasets.
- **`ai_assistant.py`:** Deterministic intent router supporting natural questions, shorthand IDs (`m104`, `sp1 30d`, `+7d`), and fuzzy matching — no external LLM API keys required.
- **`attachment_processing.py`:** Extracts text from uploaded `TXT`, `MD`, `CSV`, text-based `PDF`, and image files (via local Tesseract OCR when installed). Keyword-matches extracted lines against the user's question. Rejects unsupported file types with HTTP `415` and invalid UTF-8 text files cleanly. Uploaded files are not persisted to disk.

---

## REST API Reference

Interactive Swagger docs: `http://127.0.0.1:8000/docs`.

| Category | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Root** | `GET` | `/` | Service metadata and Swagger pointer |
| **System** | `GET` | `/api/health` | Service status, loaded models, and dataset counts |
| **System** | `GET` | `/api/dashboard` | KPIs, `SP-001` forecast, watchlist, alerts, and priority queues |
| **Inventory** | `GET` | `/api/inventory` | Filterable 105-SKU catalog (`category`, `classification`, `search`) |
| **Inventory** | `GET` | `/api/inventory/recommendations` | Reorder list (`only_reorder` query flag) |
| **Assets & Alerts** | `GET` | `/api/assets` | All 25 assets with latest telemetry and anomaly scores |
| **Assets & Alerts** | `GET` | `/api/assets/{asset_id}/history` | Latest 30 sensor observations for an asset |
| **Assets & Alerts** | `GET` | `/api/alerts` | Unified plant alerts (`severity`, `alert_type` filters) |
| **Maintenance** | `GET` | `/api/maintenance` | Asset risk profiles and prioritized work orders |
| **Maintenance** | `GET` | `/api/maintenance/priorities` | Ranked queue and weighting note |
| **Maintenance** | `PATCH` | `/api/maintenance/{work_order_id}/status` | Persist status (`Pending`, `In Progress`, `Scheduled`, `Completed`) |
| **ML & Inference** | `GET` | `/api/models/metrics` | Training/evaluation metrics and artifact paths |
| **ML & Inference** | `POST` | `/api/forecast` | Multi-step demand forecast (`7`, `14`, or `30` days) |
| **ML & Inference** | `POST` | `/api/anomaly-detection` | Real-time `IsolationForest` scoring on sensor readings |
| **Simulation & AI** | `POST` | `/api/simulate` | Live before/after recalculation under shock parameters |
| **Simulation & AI** | `POST` | `/api/copilot` | Context-aware Python Copilot (`multipart/form-data`: `question`, optional `files`) |

### Sample Payloads

**`POST /api/forecast`**
```json
{
  "part_id": "SP-001",
  "horizon": 7
}
```

**`POST /api/anomaly-detection`**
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

**`POST /api/simulate`**
```json
{
  "lead_time_delta_days": 7,
  "demand_increase_pct": 0.0,
  "inventory_change_pct": 0.0
}
```

**`POST /api/copilot`** (`multipart/form-data`)
- `question`: `"Explain why machine M-104 is critical."`
- `files` *(optional)*: one or more supported files (`.txt`, `.md`, `.csv`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`).

---

## Testing & Validation

### Unit Tests
Run the `unittest` suite inside `ml-service/`:

```powershell
cd ml-service
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

Covers UTF-8 TXT/MD/CSV extraction, unsupported file rejection (HTTP `415`), non-UTF-8 rejection, and keyword-matched Q&A over extracted text (`tests/test_attachment_processing.py`).

### Live API Smoke Check
Run while `uvicorn` is listening on `127.0.0.1:8000`:

```powershell
.\.venv\Scripts\python.exe -c "
import json, urllib.request
def get(p): return json.loads(urllib.request.urlopen('http://127.0.0.1:8000' + p).read().decode())
def post(p, b):
    req = urllib.request.Request('http://127.0.0.1:8000' + p, data=json.dumps(b).encode(), headers={'Content-Type': 'application/json'}, method='POST')
    return json.loads(urllib.request.urlopen(req).read().decode())
assert get('/api/health')['status'] == 'ok'
assert post('/api/forecast', {'part_id': 'SP-001', 'horizon': 14})['total_predicted_demand'] > 0
assert post('/api/anomaly-detection', {'asset_id': 'M-104', 'temperature': 96.8, 'vibration': 9.85, 'pressure': 11.4, 'operating_hours': 14820, 'historical_failure_frequency': 5.4})['is_anomaly']
assert post('/api/simulate', {'lead_time_delta_days': 7, 'demand_increase_pct': 0, 'inventory_change_pct': 0})['comparison']['critical_shortages']['delta'] > 0
print('Smoke validation passed.')
"
```

---

## Limitations

- **Synthetic Data:** Generated deterministically for demo purposes; not calibrated to real industrial machinery.
- **File Persistence:** `PATCH /api/maintenance/{work_order_id}/status` writes directly to `datasets/work_orders.json` without multi-user locking or database transactions.
- **OCR Dependency:** Image attachments require Tesseract OCR installed on `PATH` and only extract recognized text (no free-form visual reasoning).
- **Rule-Based Copilot:** Uses deterministic routing and keyword matching rather than an external or local LLM.
