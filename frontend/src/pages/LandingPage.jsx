import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bot,
  Layers,
  Package,
  Server,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { api } from '../services/api'

const COPILOT_SHORTCUTS = [
  'Summarize the current manufacturing risk.',
  'What should we reorder today?',
  'What happens if supplier lead time increases by 7 days?',
  'Explain why machine M-104 is critical.',
]

let landingDataRequest

function fetchLandingData() {
  if (!landingDataRequest) {
    landingDataRequest = api
      .getDashboard()
      .then(async (dashboard) => ({
        dashboard,
        metrics: dashboard.model_metrics ?? (await api.getModelMetrics()),
      }))
      .finally(() => {
        landingDataRequest = null
      })
  }

  return landingDataRequest
}

export default function LandingPage() {
  const [dashboard, setDashboard] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [backendOnline, setBackendOnline] = useState(null)

  useEffect(() => {
    let active = true
    fetchLandingData()
      .then(({ dashboard: d, metrics: m }) => {
        if (!active) return
        setDashboard(d)
        setMetrics(m)
        setBackendOnline(true)
      })
      .catch(() => {
        if (active) setBackendOnline(false)
      })
    return () => {
      active = false
    }
  }, [])

  const kpis = dashboard?.kpis || {}
  const rf = metrics?.demand_forecaster || {}
  const iso = metrics?.anomaly_detector || {}
  const topAsset = dashboard?.equipment_overview?.[0]
  const topWo = dashboard?.maintenance_priority_queue?.[0]
  const topPart = dashboard?.critical_parts_watchlist?.[0]

  return (
    <div className="min-h-screen bg-[#0b0c0a] text-white selection:bg-[#9af835]/40 selection:text-[#0b0c0a]">
      {/* White Hero Canvas */}
      <div className="bg-white text-[#111210]">
        {/* Standard Navbar */}
        <header className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 py-4 flex items-center justify-between gap-4">
          {/* Left: Logo + Level MAINTAI */}
          <Link to="/" className="inline-flex items-center gap-2.5 group shrink-0">
            <span className="w-8 h-8 rounded-xl bg-[#9af835] p-1 grid place-items-center shrink-0 transition-transform group-hover:scale-105 shadow-sm">
              <img
                src="/maintai-logo.png"
                alt="M"
                className="w-full h-full block object-contain"
              />
            </span>
            <span className="font-editorial text-[22px] font-bold leading-[0.85] tracking-[0.07em] text-[#111210] pt-[2px]">
              MAINTAI
            </span>
          </Link>

          {/* Center: Standard Text Navigation */}
          <nav className="hidden md:flex items-center gap-7">
            <a
              href="#"
              className="text-sm font-semibold text-[#111210] transition-colors"
            >
              Home
            </a>
            <a
              href="#architecture"
              className="text-sm font-medium text-[#62665d] hover:text-[#111210] transition-colors"
            >
              ML Models
            </a>
            <a
              href="#workflow"
              className="text-sm font-medium text-[#62665d] hover:text-[#111210] transition-colors"
            >
              Decision Loop
            </a>
            <a
              href="#modules"
              className="text-sm font-medium text-[#62665d] hover:text-[#111210] transition-colors"
            >
              Modules
            </a>
            <Link
              to="/simulator"
              className="text-sm font-medium text-[#62665d] hover:text-[#111210] transition-colors"
            >
              Simulator
            </Link>
          </nav>

          {/* Right: Dual Pill CTAs (Neon Lime + Dark Outlined) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#9af835] hover:bg-[#aefb55] text-[#0b0c0a] text-xs font-bold transition-colors shadow-sm"
            >
              Open Dashboard
            </Link>
            <Link
              to="/copilot"
              className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#171815] hover:bg-[#272924] text-white border border-[#9af835]/55 text-xs font-semibold transition-colors"
            >
              AI Copilot
            </Link>
          </div>
        </header>

        {/* Hero Section */}
        <section className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-6">
              

              <h1 className="font-editorial-display text-4xl sm:text-5xl lg:text-[4rem] font-normal leading-[1.03] text-[#111210]">
                Anticipate spare-part shortages{' '}
                <em className="italic font-normal text-[#78b91f]">
                  before
                </em>{' '}
                machine downtime cascades.
              </h1>

              <p className="font-editorial text-lg sm:text-[21px] leading-[1.45] text-[#454842] max-w-2xl">
                MaintAI connects <strong className="font-medium text-[#111210]">RandomForest</strong>{' '}
                time-series demand forecasting,{' '}
                <strong className="font-medium text-[#111210]">IsolationForest</strong> equipment
                anomaly detection, and supply-chain lead-time simulation into one explainable
                decision workspace—running locally with zero external LLM dependency.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#9af835] hover:bg-[#aefb55] text-[#0b0c0a] text-sm font-bold transition-colors shadow-sm"
                >
                  Launch Operations Dashboard
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/simulator"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#111210]/20 bg-[#0d0e0c] hover:bg-[#222420] text-white text-sm font-semibold transition-colors"
                >
                  <Sliders className="w-4 h-4 text-[#9af835]" />
                  Run +7d Disruption Simulator
                </Link>
              </div>

              {/* Live Grounded Proof Strip */}
              <div className="pt-6 border-t border-[#e5e7e1] grid grid-cols-2 sm:grid-cols-4 gap-5">
                <EditorialStat
                  loading={backendOnline === null}
                  value={kpis.total_spare_parts ?? '—'}
                  label="Tracked Spare SKUs"
                  sub={kpis.critical_shortages != null ? `${kpis.critical_shortages} critical shortages` : 'Loading live...'}
                />
                <EditorialStat
                  loading={backendOnline === null}
                  value={rf.mae ?? '—'}
                  label="RF Demand MAE"
                  sub={rf.baseline_mae ? `vs ${rf.baseline_mae} 7d MA` : 'Chronological test'}
                />
                <EditorialStat
                  loading={backendOnline === null}
                  value={iso.recall != null ? `${(iso.recall * 100).toFixed(0)}%` : '—'}
                  label="Anomaly Recall"
                  sub="IsolationForest probe"
                />
                <EditorialStat
                  loading={backendOnline === null}
                  value={kpis.pending_maintenance_jobs ?? '—'}
                  label="Active Work Orders"
                  sub={kpis.blocked_by_parts != null ? `${kpis.blocked_by_parts} parts-blocked` : 'Live queue'}
                />
              </div>
            </div>

            {/* Right: Live Copilot Preview Card */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-[30px] border border-[#2e302b] bg-[#0e100d] text-white shadow-[0_20px_55px_rgba(11,12,10,0.25)]">
                <div className="relative p-5 sm:p-6 space-y-4">
                  <div className="mx-auto w-fit">
                    <div className="w-12 h-12 p-1.5">
                      <img src="/maintai-logo.png" alt="MaintAI" className="w-full h-full object-contain" />
                    </div>
                  </div>

                  <div className="text-center">
                    <p className="text-sm font-medium text-[#aeb4b6]">
                      {getTimeGreeting()}
                    </p>
                    <h3 className="font-editorial text-[25px] leading-tight text-white mt-1">
                      How can I help you?
                    </h3>
                    <p className="mt-2 text-[11px] leading-relaxed text-[#aeb4b6]">
                      Ask full questions or quick shorthand queries like{' '}
                      <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tech text-[#e9eeee]">m104</code>,{' '}
                      <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tech text-[#e9eeee]">sp1 30d</code>, or{' '}
                      <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tech text-[#e9eeee]">+7d</code>.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {COPILOT_SHORTCUTS.map((question) => (
                      <Link
                        key={question}
                        to="/copilot"
                        state={{ initialQuestion: question }}
                        className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition-colors hover:border-[#9af835]/50 hover:bg-[#171915]"
                      >
                        <span className="block text-[11px] font-semibold leading-relaxed text-white">{question}</span>
                      </Link>
                    ))}
                  </div>

                  <Link
                    to="/copilot"
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#171915] px-4 py-3 shadow-[0_8px_24px_rgba(0,0,0,0.2)] transition-colors hover:border-[#9af835]/50"
                  >
                    <span className="text-xs text-[#858d93]">Ask me anything...</span>
                    <span className="w-8 h-8 rounded-full bg-[#9af835] grid place-items-center">
                      <ArrowRight className="w-4 h-4 text-[#0b0c0a]" />
                    </span>
                  </Link>

                  <p className="flex items-center justify-center gap-2 text-center text-[10px] leading-relaxed text-[#8d9087]">
                    <img src="/maintai-full-logo.png" alt="MaintAI" className="h-4 w-[58px] object-contain" />
                                        <span>Live RandomForest, IsolationForest & decision-engine reasoning</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Section: Interconnected Decision Loop (Dark Obsidian + Lime Glow) */}
      <section
        id="workflow"
        className="relative py-16"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(154, 248, 53, 0.08), transparent 55%), #0b0c0a',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
          <div className="max-w-2xl mb-10">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9af835] font-semibold">
              Connected Intelligence
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-white mt-2">
              One continuous chain from sensor telemetry to procurement action.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <LoopCard
              step="01"
              title={topAsset ? `${topAsset.asset_id} Anomaly` : 'Sensor Anomaly'}
              metric={topAsset ? `Score ${topAsset.anomaly_score}/100` : 'IsolationForest'}
              body={
                topAsset
                  ? `${topAsset.name} flagged ${topAsset.health_status} (${topAsset.detected_signals?.slice(0, 2).join(', ')}).`
                  : 'IsolationForest detects abnormal multivariate vibration, temperature, and pressure patterns.'
              }
              to="/anomaly-detection"
              cta="Inspect Anomaly"
            />
            <LoopCard
              step="02"
              title={topWo ? `${topWo.work_order_id} Priority` : 'Maintenance Ranking'}
              metric={topWo ? `Priority ${topWo.priority_score}/100` : 'Weighted Score'}
              body={
                topWo
                  ? `${topWo.title} ranked ${topWo.priority_classification} and flagged ${topWo.parts_availability}.`
                  : 'Combines failure history, anomaly score, criticality, production impact, and spare readiness.'
              }
              to="/maintenance"
              cta="View Queue"
            />
            <LoopCard
              step="03"
              title={topPart ? `${topPart.part_id} Demand` : 'Demand Forecast'}
              metric={topPart ? `${topPart.ml_14d_predicted_demand}u / 14d` : 'RandomForest'}
              body={
                topPart
                  ? `${topPart.name}: ${topPart.available_stock} avail vs Reorder Point ${topPart.reorder_point}; order ${topPart.recommended_order_qty} units.`
                  : 'Chronologically trained RandomForestRegressor forecasts 7, 14, and 30-day spare consumption.'
              }
              to="/inventory"
              cta="Open Inventory"
            />
            <LoopCard
              step="04"
              title="Disruption Simulation"
              metric="+7d Lead Time"
              body="Test vendor delays, production surges, and inventory shocks live across all 105 SKUs and 55 work orders."
              to="/simulator"
              cta="Run Simulation"
            />
          </div>
        </div>
      </section>

      {/* Section: Dual Machine Learning Architecture (Dark Rounded Panel) */}
      <section id="architecture" className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 pb-16">
        <div className="rounded-[28px] border border-white/10 bg-[#131512] p-6 sm:p-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9af835] font-semibold">
                Verified Machine Learning
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-white mt-2">
                Honest, reproducible{' '}
                <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#9af835] text-[#0b0c0a] font-medium">
                  ML Models
                </span>{' '}
                evaluated against baselines.
              </h2>
            </div>
            <Link
              to="/anomaly-detection"
              className="text-xs font-semibold text-[#9af835] hover:underline inline-flex items-center gap-1"
            >
              Inspect live model metrics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/10 bg-[#191b17] p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs px-3 py-1 rounded-full bg-[#9af835] text-[#0b0c0a] font-bold">
                  Model 01 • RandomForestRegressor
                </span>
                <span className="text-xs font-semibold text-[#9af835]">
                  {rf.mae_improvement_pct ? `+${rf.mae_improvement_pct}% vs Baseline` : 'Trained'}
                </span>
              </div>
              <h3 className="font-editorial text-2xl font-normal text-white">
                Spare-Parts Demand Forecasting
              </h3>
              <p className="text-sm text-[#aeb2a8] leading-relaxed">
                Trained with a strict chronological 80/20 split ({rf.split_date || 'time-ordered'})
                on 38,325 daily consumption rows using lag-1, lag-7, lag-14, rolling averages,
                day-of-week, and production activity features—producing recursive 7, 14, and 30-day
                forecasts.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10">
                <div>
                  <div className="text-[11px] text-[#85897f]">Test MAE</div>
                  <div className="font-mono-tech text-base font-semibold text-white">
                    {rf.mae ?? '1.0921'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#85897f]">7d MA Baseline</div>
                  <div className="font-mono-tech text-base font-semibold text-[#b8bbb2]">
                    {rf.baseline_mae ?? '1.1765'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#85897f]">Test RMSE</div>
                  <div className="font-mono-tech text-base font-semibold text-white">
                    {rf.rmse ?? '1.4332'}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#191b17] p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs px-3 py-1 rounded-full bg-[#9af835] text-[#0b0c0a] font-bold">
                  Model 02 • IsolationForest
                </span>
                <span className="text-xs font-semibold text-[#9af835]">
                  {iso.recall != null ? `${(iso.recall * 100).toFixed(0)}% Recall` : 'Trained'}
                </span>
              </div>
              <h3 className="font-editorial text-2xl font-normal text-white">
                Equipment Operating Anomaly Detection
              </h3>
              <p className="text-sm text-[#aeb2a8] leading-relaxed">
                Fitted on healthy operating baselines across temperature, vibration, pressure,
                operating hours, and failure history, with min-max decision-score normalization to{' '}
                <span className="font-mono-tech text-white">[0, 100]</span>. Explicitly scoped to detect unusual
                operating conditions—never claiming exact remaining useful life.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10">
                <div>
                  <div className="text-[11px] text-[#85897f]">Normal Train Obs</div>
                  <div className="font-mono-tech text-base font-semibold text-white">
                    {iso.training_normal_observations ?? '732'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#85897f]">Injected Recall</div>
                  <div className="font-mono-tech text-base font-semibold text-white">
                    {iso.recall != null ? `${(iso.recall * 100).toFixed(0)}%` : '100%'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#85897f]">Normal FPR</div>
                  <div className="font-mono-tech text-base font-semibold text-[#b8bbb2]">
                    {iso.normal_false_positive_rate != null
                      ? `${(iso.normal_false_positive_rate * 100).toFixed(1)}%`
                      : '4.1%'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lower White Curved Surface (Workspace Sections + Neon-Lime Footer) */}
      <div className="bg-white text-[#111210] rounded-t-[40px] sm:rounded-t-[52px] pt-16 pb-8">
        {/* Section: Platform Modules */}
        <section id="modules" className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 pb-14">
          <div className="max-w-2xl mb-10">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#4c8f08] font-semibold">
              Workspace Sections
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#111210] mt-2">
              Every operational{' '}
              <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#9af835] text-[#0b0c0a] font-medium">
                Module
              </span>{' '}
              in one unified platform.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ModuleTile icon={Layers} title="Dashboard" desc="Executive Bento KPIs, forecast curve, and restock overview." to="/dashboard" />
            <ModuleTile icon={Server} title="Machines" desc="25 industrial assets with 30-step sensor trends and linked parts." to="/machines" />
            <ModuleTile icon={Activity} title="Anomaly Detection" desc="Interactive IsolationForest probe and fleet score distribution." to="/anomaly-detection" />
            <ModuleTile icon={Bell} title="Alerts" desc="Unified plant alert stream with severity filters and triage links." to="/alerts" />
            <ModuleTile icon={Package} title="Inventory" desc="105 SKUs, reorder points, lead times, and ML demand explanations." to="/inventory" />
            <ModuleTile icon={Wrench} title="Maintenance" desc="Explainable weighted work-order ranking with status updates." to="/maintenance" />
            <ModuleTile icon={Bot} title="AI Copilot" desc="Local context-aware assistant supporting natural & short queries." to="/copilot" />
            <ModuleTile icon={Sliders} title="Simulator" desc="What-if sliders recalculating shortages and priority shifts live." to="/simulator" />
          </div>
        </section>

        {/* Vibrant Neon-Lime Rounded Footer */}
        <footer className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
          <div className="rounded-[28px] bg-[#9af835] text-[#0b0c0a] px-6 sm:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0b0c0a]" />
              <span className="text-xs font-medium">
                <strong className="font-editorial text-base font-bold tracking-[0.06em]">MAINTAI</strong>{' '}
                — AI Spare Parts Demand & Maintenance Prioritization Planner
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
              <Link to="/dashboard" className="hover:underline">
                Dashboard
              </Link>
              <Link to="/machines" className="hover:underline">
                Machines
              </Link>
              <Link to="/copilot" className="hover:underline">
                AI Copilot
              </Link>
              <a
                href="http://127.0.0.1:8000/docs"
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                Swagger API Docs
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}

function getTimeGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  if (hour < 21) return 'Good Evening'
  return 'Good Night'
}

function EditorialStat({ value, label, sub, loading }) {
  return (
    <div>
      {loading ? (
        <div className="h-9 flex items-center" aria-label="Loading statistic">
          <span className="stat-skeleton block h-6 w-16 rounded bg-[#e8ebe3]" />
        </div>
      ) : (
        <div className="font-editorial text-2xl sm:text-3xl font-normal text-[#111210]">{value}</div>
      )}
      <div className="text-xs font-semibold text-[#111210] mt-0.5">{label}</div>
      {loading ? (
        <div className="h-4 flex items-center" aria-hidden="true">
          <span className="stat-skeleton block h-2.5 w-20 rounded bg-[#eef0ea]" />
        </div>
      ) : (
        <div className="text-[11px] text-[#666962]">{sub}</div>
      )}
    </div>
  )
}

function LoopCard({ step, title, metric, body, to, cta }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#151713] p-5 flex flex-col justify-between hover:border-[#9af835]/50 transition-colors">
      <div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono-tech text-[#9af835] font-semibold">STEP {step}</span>
          <span className="font-mono-tech px-2.5 py-0.5 rounded-full bg-white/10 text-white">
            {metric}
          </span>
        </div>
        <h3 className="font-editorial text-xl font-normal text-white mt-3">{title}</h3>
        <p className="text-xs text-[#a5a89f] leading-relaxed mt-2">{body}</p>
      </div>
      <Link
        to={to}
        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#9af835] hover:underline"
      >
        {cta} <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  )
}

function ModuleTile({ icon: Icon, title, desc, to }) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-[#e3e5de] bg-[#f7f8f5] hover:bg-white hover:border-[#9af835] text-[#111210] p-5 transition-all hover:-translate-y-0.5 flex flex-col justify-between shadow-[0_2px_10px_rgba(17,18,16,0.03)]"
    >
      <div>
        <div className="w-10 h-10 rounded-xl bg-[#9af835] grid place-items-center text-[#0b0c0a] transition-colors group-hover:bg-[#0b0c0a] group-hover:text-[#9af835]">
          <Icon className="w-4 h-4" />
        </div>
        <h3 className="font-editorial text-lg font-medium text-[#111210] mt-3.5">{title}</h3>
        <p className="text-xs text-[#555852] leading-relaxed mt-1">{desc}</p>
      </div>
      <div className="mt-4 text-[11px] font-bold text-[#111210] inline-flex items-center gap-1">
        Open section <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}
