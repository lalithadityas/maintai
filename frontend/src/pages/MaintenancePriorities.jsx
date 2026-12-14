import React, { useCallback, useEffect, useState } from 'react'
import { Activity, AlertTriangle, CheckCircle2, Play, Wrench } from 'lucide-react'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

const WO_STATUSES = ['Pending', 'In Progress', 'Scheduled', 'Completed']

export default function MaintenancePriorities() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)

  // Live IsolationForest anomaly tester state
  const [sensorForm, setSensorForm] = useState({
    asset_id: 'M-104',
    temperature: 96.8,
    vibration: 9.85,
    pressure: 11.4,
    operating_hours: 14820,
    historical_failure_frequency: 5.4,
  })
  const [anomalyResult, setAnomalyResult] = useState(null)
  const [detecting, setDetecting] = useState(false)

  const loadMaintenance = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getMaintenance()
      setData(res)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMaintenance()
  }, [loadMaintenance])

  const handleStatusChange = async (workOrderId, newStatus) => {
    setUpdatingId(workOrderId)
    try {
      await api.updateWorkOrderStatus(workOrderId, newStatus)
      await loadMaintenance()
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setUpdatingId(null)
    }
  }

  const runAnomalyCheck = async (e) => {
    e?.preventDefault()
    setDetecting(true)
    try {
      const res = await api.postAnomalyDetection(sensorForm)
      setAnomalyResult(res)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setDetecting(false)
    }
  }

  const loadAssetPreset = (asset) => {
    const r = asset.latest_readings || {}
    setSensorForm({
      asset_id: asset.asset_id,
      temperature: r.temperature ?? 64.0,
      vibration: r.vibration ?? 2.1,
      pressure: r.pressure ?? 6.2,
      operating_hours: r.operating_hours ?? asset.operating_hours,
      historical_failure_frequency: asset.historical_failure_frequency,
    })
  }

  const summary = data?.summary || {}

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Maintenance Prioritization & Equipment Health</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          {data?.weights_note || 'Explainable risk ranking combining IsolationForest anomaly scores, asset criticality, failure history, and spare-part availability.'}
        </p>
      </div>

      <ErrorBanner error={error} onRetry={loadMaintenance} />

      {/* Live IsolationForest Inspector */}
      <div className="industrial-card rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              Live IsolationForest Anomaly Detection Probe
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Test sensor telemetry against the trained IsolationForest artifact (detects unusual operating conditions, not exact remaining useful life).
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setSensorForm({
                  asset_id: 'M-104',
                  temperature: 96.8,
                  vibration: 9.85,
                  pressure: 11.4,
                  operating_hours: 14820,
                  historical_failure_frequency: 5.4,
                })
              }
              className="px-2.5 py-1 rounded bg-red-500/15 border border-red-500/40 text-[11px] text-red-300 hover:bg-red-500/25 cursor-pointer"
            >
              Load M-104 Critical Preset
            </button>
            <button
              type="button"
              onClick={() =>
                setSensorForm({
                  asset_id: 'M-101',
                  temperature: 62.5,
                  vibration: 2.0,
                  pressure: 6.2,
                  operating_hours: 5200,
                  historical_failure_frequency: 1.1,
                })
              }
              className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-[11px] text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
            >
              Load Healthy Preset
            </button>
          </div>
        </div>

        <form onSubmit={runAnomalyCheck} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end">
          <Field
            label="Asset ID"
            type="text"
            value={sensorForm.asset_id}
            onChange={(v) => setSensorForm({ ...sensorForm, asset_id: v })}
          />
          <Field
            label="Temp (°C)"
            type="number"
            step="0.1"
            value={sensorForm.temperature}
            onChange={(v) => setSensorForm({ ...sensorForm, temperature: Number(v) })}
          />
          <Field
            label="Vibration (mm/s)"
            type="number"
            step="0.05"
            value={sensorForm.vibration}
            onChange={(v) => setSensorForm({ ...sensorForm, vibration: Number(v) })}
          />
          <Field
            label="Pressure (bar)"
            type="number"
            step="0.1"
            value={sensorForm.pressure}
            onChange={(v) => setSensorForm({ ...sensorForm, pressure: Number(v) })}
          />
          <Field
            label="Runtime (hrs)"
            type="number"
            value={sensorForm.operating_hours}
            onChange={(v) => setSensorForm({ ...sensorForm, operating_hours: Number(v) })}
          />
          <Field
            label="Failures / yr"
            type="number"
            step="0.1"
            value={sensorForm.historical_failure_frequency}
            onChange={(v) => setSensorForm({ ...sensorForm, historical_failure_frequency: Number(v) })}
          />
          <button
            type="submit"
            disabled={detecting}
            className="h-9 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            {detecting ? 'Scoring...' : 'Run Model'}
          </button>
        </form>

        {anomalyResult && (
          <div className="mt-4 rounded-lg bg-slate-900/90 border border-slate-700 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">{anomalyResult.asset_id}</span>
                <StatusBadge label={anomalyResult.status} />
                <span className="font-mono text-sky-300">
                  Anomaly Score: {anomalyResult.anomaly_score}/100 (raw: {anomalyResult.raw_decision_score})
                </span>
              </div>
              <div className="text-slate-300">
                Detected signals:{' '}
                <span className="text-amber-300">
                  {anomalyResult.detected_signals?.length ? anomalyResult.detected_signals.join(', ') : 'None (nominal)'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">{anomalyResult.normalization_method}</div>
            </div>
            <div className="text-[11px] text-slate-400 max-w-sm">{anomalyResult.interpretation_note}</div>
          </div>
        )}
      </div>

      {/* Equipment Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-white">
            Monitored Equipment Fleet ({summary.total_assets ?? 0} assets — {summary.at_risk_equipment ?? 0} at risk)
          </h2>
          <span className="text-[11px] text-slate-400">Click any asset card to load its telemetry into the probe</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {data?.assets?.slice(0, 12).map((a) => {
            const r = a.latest_readings || {}
            return (
              <div
                key={a.asset_id}
                onClick={() => loadAssetPreset(a)}
                className={`industrial-card rounded-xl p-4 cursor-pointer transition-colors hover:border-sky-500/60 ${
                  a.health_status === 'Critical' ? 'border-red-500/40' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-white">{a.asset_id}</span>
                  <StatusBadge label={a.health_status} />
                </div>
                <div className="text-xs font-medium text-slate-200 mt-1 truncate">{a.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{a.line}</div>

                <div className="grid grid-cols-3 gap-1.5 mt-3 text-[11px] bg-slate-900/80 rounded-lg p-2 border border-slate-800">
                  <div>
                    <div className="text-slate-500">Temp</div>
                    <div className="font-mono text-slate-200">{r.temperature}°C</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Vib</div>
                    <div className="font-mono text-slate-200">{r.vibration}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Pres</div>
                    <div className="font-mono text-slate-200">{r.pressure}b</div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Anomaly: <strong className="text-white font-mono">{a.anomaly_score}</strong>
                  </span>
                  <span className="text-slate-400">
                    Risk: <strong className="text-sky-300 font-mono">{a.risk_score}</strong>
                  </span>
                </div>
                <div className="text-[11px] text-amber-300/90 mt-1.5 truncate">
                  {a.detected_signals?.length ? a.detected_signals.join(' • ') : 'Nominal sensor profile'}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Work Orders Table */}
      <div className="industrial-card rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Wrench className="w-4 h-4 text-indigo-400" />
            Prioritized Maintenance Work Orders ({summary.pending_maintenance_jobs ?? 0} pending, {summary.blocked_by_parts ?? 0} blocked by parts)
          </h2>
          {loading && <span className="text-xs text-sky-400">Refreshing...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/90 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Work Order / Asset</th>
                <th className="px-3 py-2.5 font-medium">Score</th>
                <th className="px-3 py-2.5 font-medium">Priority</th>
                <th className="px-3 py-2.5 font-medium">Required Parts</th>
                <th className="px-3 py-2.5 font-medium">Recommended Action & Reasoning</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data?.work_orders?.map((wo) => (
                <tr key={wo.work_order_id} className="hover:bg-slate-900/50 align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{wo.work_order_id} • {wo.asset_id}</div>
                    <div className="text-slate-200 font-medium mt-0.5 max-w-[220px]">{wo.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {wo.work_type} • Urgency: {wo.urgency} • Due {wo.due_date}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-white text-sm">{wo.priority_score}</td>
                  <td className="px-3 py-3">
                    <StatusBadge label={wo.priority_classification} />
                  </td>
                  <td className="px-3 py-3 space-y-1.5">
                    <StatusBadge label={wo.parts_availability} />
                    <div className="space-y-0.5 pt-1">
                      {wo.required_parts?.map((rp) => (
                        <div key={rp.part_id} className="text-[11px] flex items-center gap-1 text-slate-300">
                          {rp.sufficient_for_job ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
                          )}
                          <span>
                            {rp.part_id}: need {rp.quantity_required} (avail {rp.available_stock})
                          </span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3 max-w-md space-y-1">
                    <div className="text-slate-100 font-medium">{wo.recommended_action}</div>
                    <div className="text-[11px] text-slate-400 leading-relaxed">{wo.reason_for_prioritization}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={wo.status}
                      disabled={updatingId === wo.work_order_id}
                      onChange={(e) => handleStatusChange(wo.work_order_id, e.target.value)}
                      className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500 cursor-pointer"
                    >
                      {WO_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function Field({ label, type, value, onChange, step }) {
  return (
    <div>
      <label className="block text-[11px] text-slate-400 mb-1">{label}</label>
      <input
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
      />
    </div>
  )
}
