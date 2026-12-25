# MaintAI Frontend (`frontend/`)

React 18 + Vite 6 + Tailwind CSS 4 web application for the **MaintAI** Maintenance Intelligence Platform.

For the full A–Z project overview and application screenshots, see the [root `README.md`](../README.md). For the FastAPI ML backend, see [`ml-service/README.md`](../ml-service/README.md).

---

## Tech Stack

- **React 18** (`react`, `react-dom`)
- **Vite 6** (`vite`, `@vitejs/plugin-react`, `@rollup/wasm-node` override for Windows compatibility)
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **React Router 7** (`react-router-dom`)
- **Recharts** (`recharts`) for time-series forecasts and sensor charts
- **Lucide React** (`lucide-react`) for icons
- **Axios** (`axios`) for API requests

---

## Getting Started

### Prerequisites
- **Node.js 20+** and **npm**
- Running MaintAI backend (`ml-service`) on `http://127.0.0.1:8000` (optional for viewing the landing page; required for live operational modules)

### Local Setup (Windows PowerShell)

```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open **`http://127.0.0.1:5173`** in your browser.

> **Windows Note:** `npm.cmd` avoids PowerShell `.ps1` execution-policy errors. `package.json` includes an `overrides.rollup` entry using `@rollup/wasm-node` so Vite builds cleanly under Windows Application Control policies.

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm.cmd run dev` | Start Vite dev server on `http://127.0.0.1:5173` (`vite.config.js`) |
| `npm.cmd run build` | Build production bundle into `frontend/dist/` |
| `npm.cmd run preview` | Preview the built `dist/` bundle locally |

---

## Environment Variables

Copy [`.env.example`](.env.example) to `.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

- **Security:** Vite bundles all `VITE_*` variables into client-side JavaScript. Never store API keys, tokens, or secrets in `frontend/.env`.
- If `VITE_API_BASE_URL` is omitted, [`src/services/api.js`](src/services/api.js) defaults to `http://127.0.0.1:8000`.

---

## Routes & Pages

Configured in [`src/App.jsx`](src/App.jsx). Operational routes are wrapped in the shared `Layout` shell; `/` renders the standalone `LandingPage`.

| Route | Component | Description |
| :--- | :--- | :--- |
| `/` | `LandingPage.jsx` | Atmospheric hero, static sage highlights band, interactive FAQ-grounded Copilot preview, Decision Loop cards, Deep Forest Velvet ML Model scorecards, and module directory |
| `/dashboard` | `CommandCenter.jsx` | Executive KPIs, forecast curve, watchlist, maintenance queue, and alerts |
| `/machines` | `Machines.jsx` | 25 industrial assets with 30-step temperature/vibration trends and linked spare parts |
| `/anomaly-detection` | `AnomalyDetection.jsx` | Live `IsolationForest` probe, fleet anomaly scores, and model evaluation metrics |
| `/alerts` | `Alerts.jsx` | Unified alert stream with severity/type filters and acknowledge toggles |
| `/inventory` | `InventoryIntelligence.jsx` | Filterable 105-SKU catalog, reorder points, coverage days, and ML demand explanations |
| `/maintenance` | `MaintenancePriorities.jsx` | Weighted work-order priority queue with persistent status updates |
| `/copilot` | `AiCopilot.jsx` | Full streaming Python AI Copilot with shorthand queries and file attachments (TXT, MD, CSV, PDF, PNG/JPG/WEBP) |
| `/simulator` | `WhatIfSimulator.jsx` | Interactive sliders for lead-time, demand surge, and inventory shocks |

---

## Project Structure

```text
frontend/
├── .env.example                        # Env template (VITE_API_BASE_URL)
├── index.html                          # Fonts (Inter, Newsreader, JetBrains Mono) & favicon
├── package.json                        # Dependencies, scripts & Rollup WASM override
├── vercel.json                         # SPA fallback rewrite to /index.html
├── vite.config.js                      # Vite + React + Tailwind v4 config (127.0.0.1:5173)
├── public/
│   ├── favicon.png
│   ├── hero-bg-cleaned.png             # Landing page hero landscape
│   ├── maintai-full-logo.png           # Full horizontal logo
│   └── maintai-logo.png                # Transparent M icon mark
└── src/
    ├── main.jsx                        # React entrypoint
    ├── App.jsx                         # Route definitions
    ├── index.css                       # Tailwind v4, font classes, scroll-reveal animations
    ├── services/
    │   └── api.js                      # Axios client (60s timeout) & API helpers
    ├── components/
    │   ├── BackendWakeScreen.jsx       # Cold-start wake state UI
    │   ├── ErrorBanner.jsx             # Reusable API error alert
    │   ├── Layout.jsx                  # Shared sidebar/topbar shell for app modules
    │   └── StatusBadge.jsx             # Severity & health status pills
    └── pages/
        ├── LandingPage.jsx
        ├── CommandCenter.jsx
        ├── Machines.jsx
        ├── AnomalyDetection.jsx
        ├── Alerts.jsx
        ├── InventoryIntelligence.jsx
        ├── MaintenancePriorities.jsx
        ├── AiCopilot.jsx
        └── WhatIfSimulator.jsx
```

---

## Design & Behavior Notes

- **Landing Page Resilience:** The hero highlights band (`#stats`) uses static verified metrics (`105` SKUs, `1.0921` MAE, `100%` Recall, `36` Active Work Orders) and the landing-page Copilot preview answers the 4 built-in FAQ prompts locally so `/` never goes blank while a cloud-hosted backend wakes up. For all other queries, the landing preview directs users to the full `/copilot` page while the backend wakes.
- **Typography:** Loads `Inter`, `Newsreader` (`.font-editorial`, `.font-editorial-display`), and `JetBrains Mono` (`.font-mono-tech`) via Google Fonts in [`index.html`](index.html).
- **Motion Accessibility:** Scroll-reveal and hero entrance transitions in [`src/index.css`](src/index.css) respect `prefers-reduced-motion: reduce`.
- **File Uploads (`/copilot`):** Client-side composer enforces TXT, MD, CSV, PDF, PNG, JPG, WEBP; max `5` files, `5 MB` each, `10 MB` total.

---

## Deployment (Vercel)

[`vercel.json`](vercel.json) configures a catch-all rewrite to `/index.html` so React Router deep links (`/dashboard`, `/inventory`, `/copilot`, etc.) resolve cleanly on page reload.

Set `VITE_API_BASE_URL` in your Vercel project settings to your deployed `ml-service` URL (and ensure that origin is permitted by `ALLOWED_ORIGINS` on the backend).
