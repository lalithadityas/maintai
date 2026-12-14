import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, Cpu, Gauge, Search, Server, Wrench } from 'lucide-react'
import {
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

const STATUS_FILTERS = ['All', 'Critical', 'Warning', 'Healthy']

export default function Machines() {
  const [assetsData, setAssetsData] = useState(null)
  const [workOrders, setWorkOrders] = useState([])
  const [selectedAsset, setSelectedAsset] = useState(null)
  const [history, setHistory] = useState([])
  const [search, setSearch] = useState('')
  const [lineFilter, setLineFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [loading, setLoading] = useState(true)
  const [histLoading, setHistLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadMachines = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [aRes, mRes] = await Promise.all([api.getAssets(), api.getMaintenance()])
      setAssetsData(aRes)
      setWorkOrders(mRes.work_orders || [])
      if (!selectedAsset && aRes.assets?.length) {
        const m104 = aRes.assets.find((a) => a.asset_id === 'M-104') || aRes.assets[0]
        setSelectedAsset(m104)
      }
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMachines()
  }, [loadMachines])

  useEffect(() => {
    if (!selectedAsset?.asset_id) return
    setHistLoading(true)
    api
      .getAssetHistory(selectedAsset.asset_id)
      .then((res) => setHistory(res.observations || []))
      .catch((err) => setError(formatApiError(err)))
      .finally(() => setHistLoading(false))
  }, [selectedAsset])

  const lines = useMemo(() => {
    const set = new Set((assetsData?.assets || []).map((a) => a.line))
    return ['All', ...Array.from(set)]
  }, [assetsData])

  const filteredAssets = useMemo(() => {
    return (assetsData?.assets || []).filter((a) => {
      if (lineFilter !== 'All' && a.line !== lineFilter) return false
      if (statusFilter !== 'All' && a.health_status !== statusFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          a.asset_id.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.line.toLowerCase().includes(q) ||
          a.asset_type.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [assetsData, lineFilter, statusFilter, search])

  const summary = assetsData?.summary || {}
  const assetWOs = useMemo(
    () =>
      workOrders.filter(
        (w) => w.asset_id === selectedAsset?.asset_id && w.status !== 'Completed'
      ),
    [workOrders, selectedAsset]
  )

  const chartData = history.map((o) => ({
    time: o.timestamp.slice(5, 13).replace('T', ' '),
    temperature: o.temperature,
    vibration: o.vibration,
  }))

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Machines Registry & Telemetry</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Monitor all {summary.total_assets ?? 25} industrial machines, live sensor trends, linked spare parts, and active work orders
          </p>
        </div>
        <Link
          to="/anomaly-detection"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-xs font-medium text-sky-300 hover:bg-sky-500/25 self-start"
        >
          <Activity className="w-3.5 h-3.5" />
          Open Anomaly Lab
        </Link>
      </div>

      <ErrorBanner error={error} onRetry={loadMachines} />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Total Machines" value={summary.total_assets ?? '—'} />
        <StatCard label="At-Risk Machines" value={summary.at_risk_equipment ?? '—'} color="text-amber-300" />
        <StatCard label="Critical State" value={summary.critical_equipment ?? '—'} color="text-red-400" />
        <StatCard
          label="Healthy Fleet"
          value={
            summary.total_assets != null
              ? summary.total_assets - (summary.at_risk_equipment || 0)
              : '—'
          }
          color="text-emerald-400"
        />
      </div>

      {/* Filters */}
      <div className="industrial-card rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Machine ID (e.g. M-104), name, type, or line..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={lineFilter}
            onChange={(e) => setLineFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {lines.map((l) => (
              <option key={l} value={l}>
                Line: {l}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                Health: {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Fleet Table + Machine Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 industrial-card rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-400" />
              Machine Fleet ({filteredAssets.length} shown)
            </span>
            {loading && <span className="text-[11px] text-sky-400">Loading...</span>}
          </div>
          <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 sticky top-0 z-10 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Machine</th>
                  <th className="px-3 py-2.5 font-medium">Telemetry (T / V / P)</th>
                  <th className="px-3 py-2.5 font-medium">Runtime</th>
                  <th className="px-3 py-2.5 font-medium">Anomaly</th>
                  <th className="px-3 py-2.5 font-medium">Risk</th>
                  <th className="px-3 py-2.5 font-medium">Primary Spare</th>
                  <th className="px-3 py-2.5 font-medium">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredAssets.map((a) => {
                  const r = a.latest_readings || {}
                  const isSel = selectedAsset?.asset_id === a.asset_id
                  return (
                    <tr
                      key={a.asset_id}
                      onClick={() => setSelectedAsset(a)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-sky-500/15' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-white">{a.asset_id}</div>
                        <div className="text-[11px] text-slate-300 max-w-[190px] truncate">{a.name}</div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[190px]">{a.line}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                        {r.temperature}°C / {r.vibration} / {r.pressure}b
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-300">
                        {a.operating_hours?.toLocaleString()}h
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-sky-300">
                        {a.anomaly_score}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-white">
                        {a.risk_score}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-300">{a.primary_part_id}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={a.health_status} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Machine Inspector */}
        <div className="industrial-card rounded-xl p-5 space-y-4 sticky top-5">
          {selectedAsset ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-sky-400">
                    {selectedAsset.asset_id} • {selectedAsset.asset_type}
                  </div>
                  <h3 className="text-base font-bold text-white mt-0.5">{selectedAsset.name}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">{selectedAsset.line}</div>
                </div>
                <StatusBadge label={selectedAsset.health_status} />
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Composite Risk</div>
                  <div className="font-mono font-bold text-white text-sm">{selectedAsset.risk_score}/100</div>
                </div>
                <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Anomaly Score</div>
                  <div className="font-mono font-bold text-sky-300 text-sm">{selectedAsset.anomaly_score}/100</div>
                </div>
                <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Criticality / Impact</div>
                  <div className="font-mono font-semibold text-white">
                    {selectedAsset.criticality_score} / {selectedAsset.production_impact_score}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Failure Rate</div>
                  <div className="font-mono font-semibold text-white">
                    {selectedAsset.historical_failure_frequency}/yr
                  </div>
                </div>
              </div>

              {selectedAsset.detected_signals?.length > 0 && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
                  <div className="font-semibold text-red-300 mb-1 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5" />
                    Detected Abnormal Signals
                  </div>
                  {selectedAsset.detected_signals.join(' • ')}
                </div>
              )}

              {/* Sensor Trend Chart */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    Recent Sensor Trend (30 obs)
                  </span>
                  {histLoading && <span className="text-[11px] text-sky-400">Loading...</span>}
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e6e8e1" />
                      <XAxis dataKey="time" tick={{ fill: '#777c72', fontSize: 9 }} />
                      <YAxis yAxisId="left" tick={{ fill: '#777c72', fontSize: 10 }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fill: '#777c72', fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e5e7e1',
                          color: '#292b26',
                          borderRadius: '8px',
                          fontSize: '11px',
                        }}
                      />
                      <Line yAxisId="left" type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#fb923c" strokeWidth={2} dot={false} />
                      <Line yAxisId="right" type="monotone" dataKey="vibration" name="Vibration (mm/s)" stroke="#f43f5e" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Linked Spares */}
              <div>
                <div className="text-xs font-semibold text-white mb-2">Required Spare Parts</div>
                <div className="space-y-1.5">
                  {selectedAsset.required_parts_status?.map((rp) => (
                    <div
                      key={rp.part_id}
                      className="rounded-lg bg-slate-900/70 border border-slate-800 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-white">{rp.part_id}</div>
                        <div className="text-[11px] text-slate-400 truncate">{rp.name}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <StatusBadge label={rp.classification} />
                        <div className="text-[10px] text-slate-400 mt-0.5">Avail: {rp.available_stock}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Linked Active Work Orders */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-indigo-400" />
                    Active Work Orders ({assetWOs.length})
                  </span>
                  <Link to="/maintenance" className="text-[11px] text-sky-400 inline-flex items-center gap-1">
                    Queue <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                {assetWOs.length > 0 ? (
                  <div className="space-y-1.5">
                    {assetWOs.map((wo) => (
                      <div key={wo.work_order_id} className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{wo.work_order_id}</span>
                          <StatusBadge label={wo.priority_classification} />
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{wo.title}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400">No open work orders for this machine.</div>
                )}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 py-8 text-center">Select a machine to inspect telemetry.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, color = 'text-white' }) {
  return (
    <div className="industrial-card rounded-xl p-3.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-xl font-bold mt-1 ${color}`}>{value}</div>
    </div>
  )
}
