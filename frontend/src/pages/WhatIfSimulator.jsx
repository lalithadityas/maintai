import React, { useCallback, useEffect, useState } from 'react'
import { ArrowRight, RotateCcw, Sliders } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

export default function WhatIfSimulator() {
  const [leadTimeDelta, setLeadTimeDelta] = useState(7)
  const [demandPct, setDemandPct] = useState(0)
  const [inventoryPct, setInventoryPct] = useState(0)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const runSimulation = useCallback(async (lt, dem, inv) => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.postSimulate({
        lead_time_delta_days: lt,
        demand_increase_pct: dem,
        inventory_change_pct: inv,
      })
      setResult(res)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      runSimulation(leadTimeDelta, demandPct, inventoryPct)
    }, 150)
    return () => clearTimeout(timer)
  }, [leadTimeDelta, demandPct, inventoryPct, runSimulation])

  const resetDefaults = () => {
    setLeadTimeDelta(0)
    setDemandPct(0)
    setInventoryPct(0)
  }

  const applyDemoShock = () => {
    setLeadTimeDelta(7)
    setDemandPct(15)
    setInventoryPct(-10)
  }

  const comp = result?.comparison || {}
  const chartData = [
    {
      metric: 'Critical Shortages',
      Before: comp.critical_shortages?.before || 0,
      After: comp.critical_shortages?.after || 0,
    },
    {
      metric: 'Low Stock SKUs',
      Before: comp.low_stock?.before || 0,
      After: comp.low_stock?.after || 0,
    },
    {
      metric: 'Blocked WOs',
      Before: comp.blocked_work_orders?.before || 0,
      After: comp.blocked_work_orders?.after || 0,
    },
    {
      metric: 'Critical WOs',
      Before: comp.critical_priority_jobs?.before || 0,
      After: comp.critical_priority_jobs?.after || 0,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">What-If Supply & Demand Scenario Simulator</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live backend recalculation across inventory reorder points, shortage classifications, and maintenance work-order risk
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setLeadTimeDelta(7)
              setDemandPct(0)
              setInventoryPct(0)
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-medium text-amber-300 cursor-pointer"
          >
            +7d Lead Time Demo
          </button>
          <button
            onClick={applyDemoShock}
            className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-xs font-medium text-red-300 cursor-pointer"
          >
            Combined Disruption
          </button>
          <button
            onClick={resetDefaults}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={() => runSimulation(leadTimeDelta, demandPct, inventoryPct)} />

      {/* Sliders */}
      <div className="industrial-card rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
        <SliderControl
          label="Supplier Lead-Time Shift"
          valueLabel={`${leadTimeDelta >= 0 ? '+' : ''}${leadTimeDelta} days`}
          min={-5}
          max={30}
          step={1}
          value={leadTimeDelta}
          onChange={setLeadTimeDelta}
          hint="Simulates customs, freight, or vendor manufacturing delays across all suppliers"
        />
        <SliderControl
          label="Production Demand Change"
          valueLabel={`${demandPct >= 0 ? '+' : ''}${demandPct}%`}
          min={-30}
          max={100}
          step={5}
          value={demandPct}
          onChange={setDemandPct}
          hint="Scales ML-predicted daily spare-part demand across all 105 SKUs"
        />
        <SliderControl
          label="Inventory Availability Shift"
          valueLabel={`${inventoryPct >= 0 ? '+' : ''}${inventoryPct}%`}
          min={-60}
          max={60}
          step={5}
          value={inventoryPct}
          onChange={setInventoryPct}
          hint="Simulates sudden stock shrinkage, quality holds, or emergency buffer injection"
        />
      </div>

      {/* Before / After Comparison KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <DeltaCard label="Critical Shortages" data={comp.critical_shortages} />
        <DeltaCard label="Low Stock SKUs" data={comp.low_stock} />
        <DeltaCard label="Total Order Units" data={comp.total_recommended_order_units} />
        <DeltaCard label="Reorder PO Cost" data={comp.total_recommended_order_cost} prefix="$" />
        <DeltaCard label="Blocked Work Orders" data={comp.blocked_work_orders} />
      </div>

      {/* Chart + Newly Critical Parts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="industrial-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-400" />
              Before vs. After Risk Impact
            </h2>
            {loading && <span className="text-xs text-sky-400">Recalculating...</span>}
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e8e1" />
                <XAxis dataKey="metric" tick={{ fill: '#777c72', fontSize: 11 }} />
                <YAxis tick={{ fill: '#777c72', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e5e7e1',
                    color: '#292b26',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#555950' }} />
                <Bar dataKey="Before" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="After" fill="#a8c72d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Newly Critical Spare Parts */}
        <div className="industrial-card rounded-xl p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-white mb-3">
            Newly Critical Spare Parts ({result?.newly_critical_parts?.length || 0})
          </h2>
          <div className="overflow-y-auto max-h-64">
            {result?.newly_critical_parts?.length ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="pb-2 font-medium">Part</th>
                    <th className="pb-2 font-medium">Transition</th>
                    <th className="pb-2 font-medium">ROP</th>
                    <th className="pb-2 font-medium">Order Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.newly_critical_parts.map((p) => (
                    <tr key={p.part_id}>
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-white">{p.part_id}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[160px]">{p.name}</div>
                      </td>
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-1">
                          <StatusBadge label={p.before_status} />
                          <ArrowRight className="w-3 h-3 text-slate-500" />
                          <StatusBadge label={p.after_status} />
                        </div>
                      </td>
                      <td className="py-2 pr-2 font-mono text-slate-300">
                        {p.before_rop} → {p.after_rop}
                      </td>
                      <td className="py-2 font-mono text-amber-300 font-semibold">
                        {p.before_reorder_qty} → {p.after_reorder_qty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-xs text-slate-400 py-10 text-center">
                No additional spare parts crossed into Critical Shortage under the current parameters.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reorder Quantity Changes + Maintenance Priority Changes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="industrial-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Top Reorder Quantity Changes</h2>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="pb-2 font-medium">Part</th>
                  <th className="pb-2 font-medium">Lead Time</th>
                  <th className="pb-2 font-medium">ROP</th>
                  <th className="pb-2 font-medium">Order Qty</th>
                  <th className="pb-2 font-medium">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {result?.reorder_changes?.map((r) => (
                  <tr key={r.part_id}>
                    <td className="py-2 pr-2">
                      <span className="font-semibold text-white">{r.part_id}</span>{' '}
                      <span className="text-slate-400 text-[11px]">{r.name}</span>
                    </td>
                    <td className="py-2 pr-2 font-mono text-slate-300">
                      {r.before_lead_time}d → {r.after_lead_time}d
                    </td>
                    <td className="py-2 pr-2 font-mono text-slate-300">
                      {r.before_rop} → {r.after_rop}
                    </td>
                    <td className="py-2 pr-2 font-mono text-white">
                      {r.before_reorder_qty} → {r.after_reorder_qty}
                    </td>
                    <td className={`py-2 font-mono font-bold ${r.reorder_qty_delta > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
                      {r.reorder_qty_delta >= 0 ? `+${r.reorder_qty_delta}` : r.reorder_qty_delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="industrial-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Maintenance Work-Order Priority Shifts</h2>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            {result?.priority_changes?.length ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="pb-2 font-medium">Work Order</th>
                    <th className="pb-2 font-medium">Priority Score</th>
                    <th className="pb-2 font-medium">Parts Availability Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.priority_changes.map((w) => (
                    <tr key={w.work_order_id}>
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-white">{w.work_order_id} • {w.asset_id}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[180px]">{w.title}</div>
                      </td>
                      <td className="py-2 pr-2 font-mono">
                        {w.before_priority_score} → <strong className="text-white">{w.after_priority_score}</strong>{' '}
                        <span className={w.priority_delta > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                          ({w.priority_delta >= 0 ? `+${w.priority_delta}` : w.priority_delta})
                        </span>
                      </td>
                      <td className="py-2">
                        <div className="flex items-center gap-1 flex-wrap">
                          <StatusBadge label={w.before_parts_availability} />
                          <ArrowRight className="w-3 h-3 text-slate-500" />
                          <StatusBadge label={w.after_parts_availability} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-xs text-slate-400 py-10 text-center">
                Work-order priority scores remain unchanged under these parameters (try reducing inventory availability or increasing lead time + demand).
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SliderControl({ label, valueLabel, min, max, step, value, onChange, hint }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-white">{label}</span>
        <span className="font-mono font-bold text-sky-300">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-500 cursor-pointer"
      />
      <div className="text-[11px] text-slate-400">{hint}</div>
    </div>
  )
}

function DeltaCard({ label, data, prefix = '' }) {
  const before = data?.before ?? 0
  const after = data?.after ?? 0
  const delta = data?.delta ?? 0
  const fmt = (v) => `${prefix}${typeof v === 'number' ? v.toLocaleString() : v}`
  return (
    <div className="industrial-card rounded-xl p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-lg font-bold text-white mt-1.5 font-mono">
        {fmt(before)} → {fmt(after)}
      </div>
      <div className={`text-xs font-mono font-semibold mt-1 ${delta > 0 ? 'text-red-400' : delta < 0 ? 'text-emerald-400' : 'text-slate-400'}`}>
        {delta > 0 ? `+${fmt(delta)}` : delta < 0 ? fmt(delta) : 'No change'}
      </div>
    </div>
  )
}
