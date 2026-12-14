import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, ArrowRight, Bell, Check, RefreshCw, RotateCcw, Search } from 'lucide-react'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

const SEVERITY_OPTS = ['All', 'Critical', 'Warning']
const TYPE_OPTS = ['All', 'Equipment Anomaly', 'Blocked Work Order', 'Spare Shortage']

export default function Alerts() {
  const [data, setData] = useState(null)
  const [severity, setSeverity] = useState('All')
  const [alertType, setAlertType] = useState('All')
  const [search, setSearch] = useState('')
  const [acknowledged, setAcknowledged] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadAlerts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getAlerts()
      setData(res)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAlerts()
  }, [loadAlerts])

  const filteredAlerts = useMemo(() => {
    return (data?.alerts || []).filter((al) => {
      if (severity !== 'All' && al.severity !== severity) return false
      if (alertType !== 'All' && al.type !== alertType) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          al.title.toLowerCase().includes(q) ||
          al.detail.toLowerCase().includes(q) ||
          al.entity_id.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [data, severity, alertType, search])

  const summary = data?.summary || {}
  const ackCount = Object.values(acknowledged).filter(Boolean).length

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Plant Alerts Center</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live unified feed of equipment anomalies, spare-part shortages, and parts-blocked maintenance jobs
          </p>
        </div>
        <div className="flex gap-2">
          {ackCount > 0 && (
            <button
              onClick={() => setAcknowledged({})}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Acknowledged ({ackCount})
            </button>
          )}
          <button
            onClick={loadAlerts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Alerts
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={loadAlerts} />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <SummaryCard label="Total Alerts" value={summary.total_alerts ?? '—'} />
        <SummaryCard label="Critical" value={summary.critical ?? '—'} color="text-red-400" />
        <SummaryCard label="Warning" value={summary.warning ?? '—'} color="text-amber-300" />
        <SummaryCard label="Equipment Anomalies" value={summary.equipment_anomalies ?? '—'} color="text-sky-300" />
        <SummaryCard label="Blocked Work Orders" value={summary.blocked_work_orders ?? '—'} color="text-red-400" />
        <SummaryCard label="Spare Shortages" value={summary.spare_shortages ?? '—'} color="text-amber-300" />
      </div>

      {/* Filters */}
      <div className="industrial-card rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter alerts by ID (M-104, SP-001, WO-2001) or keyword..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {SEVERITY_OPTS.map((s) => (
              <option key={s} value={s}>
                Severity: {s}
              </option>
            ))}
          </select>
          <select
            value={alertType}
            onChange={(e) => setAlertType(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {TYPE_OPTS.map((t) => (
              <option key={t} value={t}>
                Type: {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Alert List */}
      <div className="space-y-3">
        <div className="text-xs text-slate-400 flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-sky-400" />
          Showing {filteredAlerts.length} active alerts
        </div>

        {filteredAlerts.map((al) => {
          const isAck = Boolean(acknowledged[al.id])
          return (
            <div
              key={al.id}
              className={`industrial-card rounded-xl p-4 transition-opacity ${
                isAck ? 'opacity-55' : ''
              } ${al.severity === 'Critical' && !isAck ? 'border-red-500/35' : ''}`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <AlertOctagon
                      className={`w-4 h-4 shrink-0 ${
                        al.severity === 'Critical' ? 'text-red-400' : 'text-amber-300'
                      }`}
                    />
                    <StatusBadge label={al.severity} />
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                      {al.type}
                    </span>
                    <span className="font-mono text-[11px] text-sky-300 bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 rounded">
                      {al.metric}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white">{al.title}</div>
                  <div className="text-xs text-slate-300">{al.detail}</div>
                  <div className="text-xs text-emerald-300/90 pt-0.5">
                    Recommended Action: {al.recommended_action}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setAcknowledged((prev) => ({ ...prev, [al.id]: !prev[al.id] }))
                    }
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                      isAck
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isAck ? 'Acknowledged' : 'Acknowledge'}
                  </button>
                  <Link
                    to={al.target_route}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-xs font-medium text-sky-300"
                  >
                    Inspect <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SummaryCard({ label, value, color = 'text-white' }) {
  return (
    <div className="industrial-card rounded-xl p-3.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-lg font-bold mt-1 ${color}`}>{value}</div>
    </div>
  )
}
