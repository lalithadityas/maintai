import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Package,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

const WATCHLIST_TABS = ['Critical shortage', 'Low stock', 'Healthy', 'Overstock']

export default function CommandCenter() {
  const [data, setData] = useState(null)
  const [inventoryItems, setInventoryItems] = useState([])
  const [forecast, setForecast] = useState(null)
  const [horizon, setHorizon] = useState(14)
  const [activeTab, setActiveTab] = useState('Critical shortage')
  const [loading, setLoading] = useState(true)
  const [forecastLoading, setForecastLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [dashRes, invRes] = await Promise.all([api.getDashboard(), api.getInventory()])
      setData(dashRes)
      setForecast(dashRes.featured_forecast)
      setInventoryItems(invRes.items || [])
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const handleHorizonChange = async (newHorizon) => {
    setHorizon(newHorizon)
    setForecastLoading(true)
    try {
      const res = await api.postForecast('SP-001', newHorizon)
      setForecast(res)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setForecastLoading(false)
    }
  }

  const filteredWatchlist = useMemo(
    () => inventoryItems.filter((item) => item.classification === activeTab).slice(0, 5),
    [inventoryItems, activeTab]
  )

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 h-72 rounded-2xl bg-slate-200/70" />
          <div className="lg:col-span-5 h-72 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    )
  }

  const kpis = data?.kpis || {}
  const rfMetrics = data?.model_metrics?.demand_forecaster || {}

  // Build smooth dual-series chart data
  const chartData = []
  if (forecast?.historical_recent) {
    for (const h of forecast.historical_recent.slice(-10)) {
      chartData.push({
        date: h.date.slice(5),
        actual: h.consumption,
        predicted: null,
      })
    }
  }
  if (forecast?.predictions) {
    for (const p of forecast.predictions) {
      chartData.push({
        date: p.date.slice(5),
        actual: null,
        predicted: p.predicted_demand,
      })
    }
  }

  // Sparkline data for AI Restock Recommendation card
  const sparkData = (forecast?.predictions || []).slice(0, 10).map((p, idx) => ({
    day: idx + 1,
    val: p.predicted_demand,
  }))

  const shortagePct = kpis.total_spare_parts
    ? Math.round(((kpis.critical_shortages || 0) / kpis.total_spare_parts) * 100)
    : 0
  const blockedPct = kpis.pending_maintenance_jobs
    ? Math.round(((kpis.blocked_by_parts || 0) / kpis.pending_maintenance_jobs) * 100)
    : 0

  return (
    <div className="space-y-4">
      <ErrorBanner error={error} onRetry={loadDashboard} />

      {data && (
        <>
          {/* ROW 1: 4 Equal KPI Cards (Card 1 Dark Featured, Cards 3 & 4 Radial Gauges) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Card 1: Dark Featured Card */}
            <div className="featured-dark-card p-5 flex flex-col justify-between min-h-[144px]">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-full bg-[#32342f] grid place-items-center">
                  <Package className="w-4 h-4 text-[#d4f24b]" />
                </span>
                <Link
                  to="/inventory"
                  title="Open Inventory"
                  className="w-8 h-8 rounded-full border border-white/15 grid place-items-center text-white/80 hover:bg-white/10 transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="mt-3">
                <div className="text-xs featured-muted">Total Spare Parts</div>
                <div className="text-2xl font-bold featured-value mt-0.5">
                  {kpis.total_spare_parts?.toLocaleString()}
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-[#d4f24b]/15 text-[#d4f24b] font-semibold">
                  +${Math.round((kpis.inventory_value || 0) / 1000).toLocaleString()}K Value
                </span>
                <span className="featured-muted">{kpis.recommended_order_units} units to reorder</span>
              </div>
            </div>

            {/* Card 2: At-Risk Equipment */}
            <div className="industrial-card p-5 flex flex-col justify-between min-h-[144px]">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-full bg-[#f0f6d2] grid place-items-center">
                  <Activity className="w-4 h-4 text-[#6d8714]" />
                </span>
                <Link
                  to="/machines"
                  title="Open Machines"
                  className="w-8 h-8 rounded-full border border-[#e5e7df] grid place-items-center text-slate-500 hover:bg-slate-100 transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="mt-3">
                <div className="text-xs text-slate-500">At-Risk Equipment</div>
                <div className="text-2xl font-bold text-[#222321] mt-0.5">
                  {kpis.at_risk_equipment} <span className="text-xs font-medium text-slate-400">/ 25</span>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                  {kpis.critical_equipment} Critical
                </span>
                <span className="text-slate-400">IsolationForest monitored</span>
              </div>
            </div>

            {/* Card 3: Critical Shortages with Radial Arc */}
            <div className="industrial-card p-5 flex flex-col justify-between min-h-[144px]">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-full bg-amber-50 grid place-items-center">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                </span>
                <Link
                  to="/alerts"
                  title="Open Alerts"
                  className="w-8 h-8 rounded-full border border-[#e5e7df] grid place-items-center text-slate-500 hover:bg-slate-100 transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">Critical Shortages</div>
                  <div className="text-2xl font-bold text-[#222321] mt-0.5">
                    {kpis.critical_shortages}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                      +{kpis.low_stock_parts} Low
                    </span>
                    <span className="text-slate-400">SKUs at risk</span>
                  </div>
                </div>
                <RadialGauge
                  percent={Math.min(100, Math.max(8, shortagePct))}
                  centerTop={`${kpis.critical_shortages} SKUs`}
                  centerSub="Critical"
                  color="#b8d936"
                />
              </div>
            </div>

            {/* Card 4: Pending Maintenance with Radial Arc */}
            <div className="industrial-card p-5 flex flex-col justify-between min-h-[144px]">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-full bg-rose-50 grid place-items-center">
                  <Wrench className="w-4 h-4 text-rose-500" />
                </span>
                <Link
                  to="/maintenance"
                  title="Open Maintenance"
                  className="w-8 h-8 rounded-full border border-[#e5e7df] grid place-items-center text-slate-500 hover:bg-slate-100 transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">Pending Work Orders</div>
                  <div className="text-2xl font-bold text-[#222321] mt-0.5">
                    {kpis.pending_maintenance_jobs} Jobs
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 font-semibold">
                      {kpis.blocked_by_parts} Blocked
                    </span>
                    <span className="text-slate-400">by parts</span>
                  </div>
                </div>
                <RadialGauge
                  percent={Math.min(100, Math.max(10, blockedPct))}
                  centerTop={`${blockedPct}%`}
                  centerSub="Blocked"
                  color="#f43f5e"
                />
              </div>
            </div>
          </div>

          {/* ROW 2: 7-Col Demand Chart + 5-Col Tabbed Inventory Watchlist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Smooth Area Chart */}
            <div className="lg:col-span-7 industrial-card p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#222321]">
                    Spare-Part Demand vs ML Forecast ({forecast?.part_id})
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {horizon}d predicted total: <strong className="text-[#222321]">{forecast?.total_predicted_demand} units</strong> • RandomForest MAE {rfMetrics.mae} vs Baseline {rfMetrics.baseline_mae}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#9aa092]" /> Actual
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#a8cc26]" /> RF Forecast
                    </span>
                  </div>
                  <div className="flex items-center gap-1 bg-[#f4f5f0] p-1 rounded-lg border border-[#e6e8e0]">
                    {[7, 14, 30].map((h) => (
                      <button
                        key={h}
                        onClick={() => handleHorizonChange(h)}
                        disabled={forecastLoading}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          horizon === h
                            ? 'bg-[#222321] text-[#ffffff]'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {h}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="h-60 w-full mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="vaultLime" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#b8dc34" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#b8dc34" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="vaultSlate" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef0ea" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#888c82', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#888c82', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#222321',
                        borderColor: '#363834',
                        borderRadius: '10px',
                        color: '#ffffff',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#d4f24b' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="actual"
                      name="Actual"
                      stroke="#94a3b8"
                      strokeWidth={2}
                      fill="url(#vaultSlate)"
                      connectNulls={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="predicted"
                      name="RF Forecast"
                      stroke="#9dc21c"
                      strokeWidth={2.5}
                      fill="url(#vaultLime)"
                      connectNulls={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right: Tabbed Inventory Watchlist (like Custom Tags & Labels in Reference Image 2) */}
            <div className="lg:col-span-5 industrial-card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#222321]">Inventory Watchlist</h2>
                  <p className="text-[11px] text-slate-400">Categorized by ML Engine</p>
                </div>
                <Link to="/inventory" className="text-xs font-semibold text-[#6e8714] hover:underline">
                  View All
                </Link>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {WATCHLIST_TABS.map((tab) => {
                  const active = activeTab === tab
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#222321] text-[#ffffff]'
                          : 'bg-[#f4f5f0] text-slate-600 hover:bg-[#e9ebe3]'
                      }`}
                    >
                      {tab}
                    </button>
                  )
                })}
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#eceee7] text-slate-400 text-[11px]">
                      <th className="pb-2 font-medium">Part Details</th>
                      <th className="pb-2 font-medium">Avail</th>
                      <th className="pb-2 font-medium">ROP</th>
                      <th className="pb-2 font-medium">Order</th>
                      <th className="pb-2 font-medium text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f2ec]">
                    {filteredWatchlist.map((item) => (
                      <tr key={item.part_id} className="hover:bg-[#f8faee]">
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-full bg-[#f1f5df] text-[#60770e] font-bold text-[10px] grid place-items-center shrink-0">
                              {item.part_id.replace('SP-', '')}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#222321] truncate max-w-[140px]">
                                {item.name}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.part_id} • {item.lead_time_days}d LT
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 font-mono text-slate-700">{item.available_stock}</td>
                        <td className="py-2.5 font-mono text-slate-500">{item.reorder_point}</td>
                        <td className="py-2.5 font-mono font-semibold text-[#222321]">
                          {item.recommended_order_qty}
                        </td>
                        <td className="py-2.5 font-mono text-right text-slate-700">
                          ${Math.round(item.estimated_order_cost).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ROW 3: 3 Bento Cards (5-Col Maintenance Table + 4-Col AI Restock Sparkline + 3-Col Alerts) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left 5 cols: Maintenance & Work Orders */}
            <div className="lg:col-span-5 industrial-card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#222321]">Maintenance & Work Orders</h2>
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/maintenance"
                    className="w-7 h-7 rounded-lg bg-[#f4f5f0] grid place-items-center text-slate-500 hover:text-slate-900"
                    title="Search work orders"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/maintenance"
                    className="w-7 h-7 rounded-lg bg-[#f4f5f0] grid place-items-center text-slate-500 hover:text-slate-900"
                    title="Filter queue"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#eceee7] text-slate-400 text-[11px]">
                      <th className="pb-2 font-medium">Job / Machine</th>
                      <th className="pb-2 font-medium">Score</th>
                      <th className="pb-2 font-medium">Priority</th>
                      <th className="pb-2 font-medium text-right">Parts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f2ec]">
                    {data.maintenance_priority_queue?.slice(0, 4).map((wo) => (
                      <tr key={wo.work_order_id} className="hover:bg-[#f8faee]">
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-full bg-[#f4f5f0] text-[#222321] font-bold text-[10px] grid place-items-center shrink-0">
                              {wo.asset_id.replace('M-', '')}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#222321] truncate max-w-[140px]">
                                {wo.work_order_id} • {wo.asset_id}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                                {wo.title}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 font-mono font-bold text-[#222321]">{wo.priority_score}</td>
                        <td className="py-2.5">
                          <StatusBadge label={wo.priority_classification} />
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusBadge label={wo.parts_availability === 'Shortage - Blocking' ? 'Shortage' : 'Ready'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Middle 4 cols: AI Restock Recommendation Sparkline Card */}
            <div className="lg:col-span-4 industrial-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#222321]">AI Restock Recommendation</h2>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="h-28 w-full mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f2ec" vertical={false} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} axisLine={false} tickLine={false} />
                      <Line
                        type="monotone"
                        dataKey="val"
                        stroke="#22c55e"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Currently to run out soon</span>
                  <span className="text-emerald-700 font-semibold">RF MAE {rfMetrics.mae}</span>
                </div>
                <div className="text-sm font-bold text-[#222321] mt-0.5">
                  {kpis.critical_shortages} Critical SKUs ({kpis.recommended_order_units} Units)
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <Link
                  to="/inventory"
                  className="py-2 px-3 rounded-xl bg-[#222321] hover:bg-[#343631] text-[#ffffff] text-xs font-semibold text-center transition-colors"
                >
                  See All
                </Link>
                <Link
                  to="/copilot"
                  className="py-2 px-3 rounded-xl border border-[#e3e5de] bg-white hover:bg-[#f5f6f1] text-[#222321] text-xs font-semibold text-center transition-colors"
                >
                  Restock Plan
                </Link>
              </div>
            </div>

            {/* Right 3 cols: Critical Alerts / Flagged Machines */}
            <div className="lg:col-span-3 industrial-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-[#222321]">Critical Alerts</h2>
                  <Bell className="w-4 h-4 text-rose-500" />
                </div>
                <div className="space-y-2.5">
                  {data.equipment_overview?.slice(0, 4).map((a) => (
                    <div key={a.asset_id} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full text-[10px] font-bold grid place-items-center shrink-0 ${
                            a.health_status === 'Critical'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {a.asset_id.replace('M-', '')}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#222321] truncate">
                            {a.asset_id}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Score {a.anomaly_score}/100
                          </div>
                        </div>
                      </div>
                      <Link
                        to="/machines"
                        className="px-2.5 py-1 rounded-lg border border-[#e5e7df] bg-[#f8f9f5] hover:bg-[#eef0e8] text-[11px] font-medium text-[#222321] shrink-0"
                      >
                        Inspect
                      </Link>
                    </div>
                  ))}
                </div>
              </div>

              <Link
                to="/alerts"
                className="mt-4 w-full py-2 rounded-xl bg-[#222321] hover:bg-[#343631] text-[#ffffff] text-xs font-semibold text-center transition-colors block"
              >
                See All
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function RadialGauge({ percent, centerTop, centerSub, color }) {
  const r = 24
  const c = 2 * Math.PI * r
  const half = c / 2
  const dash = (percent / 100) * half
  return (
    <div className="relative w-20 h-12 shrink-0 flex items-end justify-center">
      <svg viewBox="0 0 64 38" className="w-20 h-12 overflow-visible">
        <path
          d="M 8 34 A 24 24 0 0 1 56 34"
          fill="none"
          stroke="#eceee6"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 8 34 A 24 24 0 0 1 56 34"
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
        />
      </svg>
      <div className="absolute bottom-0 text-center leading-none">
        <div className="text-[11px] font-bold text-[#222321]">{centerTop}</div>
        <div className="text-[9px] text-slate-400 mt-0.5">{centerSub}</div>
      </div>
    </div>
  )
}
