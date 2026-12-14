import React, { useCallback, useEffect, useState } from 'react'
import { Activity, AlertTriangle, Cpu, Play, ShieldAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

export default function AnomalyDetection() {
  const [assets, setAssets] = useState([])
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [sensorForm, setSensorForm] = useState({
    asset_id: 'M-104',
    temperature: 96.8,
    vibration: 9.85,
    pressure: 11.4,
    operating_hours: 14820,
    historical_failure_frequency: 5.4,
  })
  const [probeResult, setProbeResult] = useState(null)
  const [probing, setProbing] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [aRes, mRes] = await Promise.all([api.getAssets(), api.getModelMetrics()])
      setAssets(aRes.assets || [])
      setMetrics(mRes.anomaly_detector || {})
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const runProbe = async (e) => {
    e?.preventDefault()
    setProbing(true)
    setError(null)
    try {
      const res = await api.postAnomalyDetection(sensorForm)
      setProbeResult(res)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setProbing(false)
    }
  }

  const loadPresetFromAsset = (asset) => {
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

  const flagged = assets.filter((a) => a.health_status !== 'Healthy' || a.is_anomaly)
  const chartData = [...assets]
    .sort((a, b) => b.anomaly_score - a.anomaly_score)
    .map((a) => ({
      asset_id: a.asset_id,
      anomaly_score: a.anomaly_score,
      status: a.health_status,
    }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">IsolationForest Anomaly Detection</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Multivariate sensor anomaly scoring trained on normal equipment observations (flags unusual operating conditions, not exact remaining useful life)
        </p>
      </div>

      <ErrorBanner error={error} onRetry={loadData} />

      {/* Model Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <MetricCard
          label="Normal Training Obs"
          value={metrics?.training_normal_observations ?? '—'}
          sub="Baseline healthy samples"
        />
        <MetricCard
          label="Injected Anomaly Recall"
          value={metrics?.recall != null ? `${(metrics.recall * 100).toFixed(0)}%` : '—'}
          sub={`${metrics?.injected_anomalies_count ?? 0} injected anomalies`}
          color="text-emerald-400"
        />
        <MetricCard
          label="Normal False Positive Rate"
          value={
            metrics?.normal_false_positive_rate != null
              ? `${(metrics.normal_false_positive_rate * 100).toFixed(1)}%`
              : '—'
          }
          sub="Healthy baseline specificity"
        />
        <MetricCard
          label="Flagged Machines"
          value={flagged.length}
          sub={`Out of ${assets.length} monitored assets`}
          color="text-amber-300"
        />
      </div>

      {/* Interactive IsolationForest Probe */}
      <div className="industrial-card rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              Interactive Sensor Telemetry Inference
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {metrics?.normalization_method || 'Normalized [0, 100] IsolationForest decision_function score.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
              M-104 Critical Preset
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
              M-101 Healthy Preset
            </button>
          </div>
        </div>

        <form onSubmit={runProbe} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end">
          <InputField label="Asset ID" type="text" value={sensorForm.asset_id} onChange={(v) => setSensorForm({ ...sensorForm, asset_id: v })} />
          <InputField label="Temp (°C)" type="number" step="0.1" value={sensorForm.temperature} onChange={(v) => setSensorForm({ ...sensorForm, temperature: Number(v) })} />
          <InputField label="Vibration (mm/s)" type="number" step="0.05" value={sensorForm.vibration} onChange={(v) => setSensorForm({ ...sensorForm, vibration: Number(v) })} />
          <InputField label="Pressure (bar)" type="number" step="0.1" value={sensorForm.pressure} onChange={(v) => setSensorForm({ ...sensorForm, pressure: Number(v) })} />
          <InputField label="Runtime (hrs)" type="number" value={sensorForm.operating_hours} onChange={(v) => setSensorForm({ ...sensorForm, operating_hours: Number(v) })} />
          <InputField label="Failures / yr" type="number" step="0.1" value={sensorForm.historical_failure_frequency} onChange={(v) => setSensorForm({ ...sensorForm, historical_failure_frequency: Number(v) })} />
          <button
            type="submit"
            disabled={probing}
            className="h-9 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            {probing ? 'Scoring...' : 'Run IsolationForest'}
          </button>
        </form>

        {probeResult && (
          <div className="mt-4 rounded-lg bg-slate-900/90 border border-slate-700 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-white text-sm">{probeResult.asset_id}</span>
                <StatusBadge label={probeResult.status} />
                <span className="font-mono text-sky-300 font-semibold">
                  Anomaly Score: {probeResult.anomaly_score}/100
                </span>
                <span className="font-mono text-slate-400">
                  (raw decision: {probeResult.raw_decision_score})
                </span>
              </div>
              <div className="text-slate-200">
                Detected Signals:{' '}
                <span className="text-amber-300">
                  {probeResult.detected_signals?.length ? probeResult.detected_signals.join(', ') : 'None (within healthy envelope)'}
                </span>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 max-w-md">{probeResult.interpretation_note}</div>
          </div>
        )}
      </div>

      {/* Fleet Distribution Chart + Flagged Assets Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="industrial-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" />
              Fleet Anomaly Score Distribution (All 25 Assets)
            </h2>
            {loading && <span className="text-xs text-sky-400">Loading...</span>}
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e8e1" />
                <XAxis dataKey="asset_id" tick={{ fill: '#777c72', fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#777c72', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e5e7e1',
                    color: '#292b26',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="anomaly_score" name="Anomaly Score" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.asset_id}
                      fill={
                        entry.status === 'Critical'
                          ? '#f43f5e'
                          : entry.status === 'Warning'
                            ? '#f59e0b'
                            : '#10b981'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="industrial-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <ShieldAlert className="w-4 h-4 text-red-400" />
            Flagged Anomalous Assets ({flagged.length})
          </h2>
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="pb-2 font-medium">Asset</th>
                  <th className="pb-2 font-medium">Score</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Detected Signals</th>
                  <th className="pb-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {flagged.map((a) => (
                  <tr key={a.asset_id} className="hover:bg-slate-900/50">
                    <td className="py-2.5 pr-2">
                      <div className="font-semibold text-white">{a.asset_id}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[140px]">{a.name}</div>
                    </td>
                    <td className="py-2.5 pr-2 font-mono font-bold text-white">{a.anomaly_score}</td>
                    <td className="py-2.5 pr-2">
                      <StatusBadge label={a.health_status} />
                    </td>
                    <td className="py-2.5 pr-2 text-[11px] text-amber-300 max-w-[180px]">
                      {a.detected_signals?.join(', ') || 'Multivariate drift'}
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => loadPresetFromAsset(a)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                      >
                        Load Probe
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {flagged.length === 0 && (
            <div className="text-xs text-slate-400 py-8 text-center flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4 text-emerald-400" />
              All assets are operating within normal parameters.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricCard({ label, value, sub, color = 'text-white' }) {
  return (
    <div className="industrial-card rounded-xl p-4">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-xl font-bold mt-1 ${color}`}>{value}</div>
      <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>
    </div>
  )
}

function InputField({ label, type, value, onChange, step }) {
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
