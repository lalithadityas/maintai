import React, { useCallback, useEffect, useState } from 'react'
import { Info, Package, Search, TrendingUp } from 'lucide-react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

const CLASSIFICATIONS = ['All', 'Critical shortage', 'Low stock', 'Healthy', 'Overstock']

export default function InventoryIntelligence() {
  const [inventory, setInventory] = useState(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [classification, setClassification] = useState('All')
  const [selectedPart, setSelectedPart] = useState(null)
  const [partForecast, setPartForecast] = useState(null)
  const [horizon, setHorizon] = useState(14)
  const [loading, setLoading] = useState(true)
  const [forecastLoading, setForecastLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadInventory = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getInventory({
        category: category === 'All' ? undefined : category,
        classification: classification === 'All' ? undefined : classification,
        search: search.trim() || undefined,
      })
      setInventory(res)
      if (!selectedPart && res.items?.length) {
        const sp001 = res.items.find((i) => i.part_id === 'SP-001') || res.items[0]
        setSelectedPart(sp001)
      }
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setLoading(false)
    }
  }, [category, classification, search])

  useEffect(() => {
    loadInventory()
  }, [loadInventory])

  const loadForecastForPart = useCallback(async (partId, hor) => {
    if (!partId) return
    setForecastLoading(true)
    try {
      const fc = await api.postForecast(partId, hor)
      setPartForecast(fc)
    } catch (err) {
      setError(formatApiError(err))
    } finally {
      setForecastLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedPart?.part_id) {
      loadForecastForPart(selectedPart.part_id, horizon)
    }
  }, [selectedPart, horizon, loadForecastForPart])

  const summary = inventory?.summary || {}
  const categories = ['All', ...(inventory?.categories || [])]

  const chartData = []
  if (partForecast?.historical_recent) {
    for (const h of partForecast.historical_recent.slice(-14)) {
      chartData.push({ date: h.date.slice(5), actual: h.consumption, predicted: null })
    }
  }
  if (partForecast?.predictions) {
    for (const p of partForecast.predictions) {
      chartData.push({ date: p.date.slice(5), actual: null, predicted: p.predicted_demand })
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Inventory Intelligence & Reorder Engine</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          ML-driven demand projections combined with supplier lead times, safety stocks, and incoming POs. Click any part for forecast & reorder explanation.
        </p>
      </div>

      <ErrorBanner error={error} onRetry={loadInventory} />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MiniStat label="Total SKUs" value={summary.total_parts ?? '—'} />
        <MiniStat label="Critical Shortage" value={summary.critical_shortages ?? '—'} color="text-red-400" />
        <MiniStat label="Low Stock" value={summary.low_stock ?? '—'} color="text-amber-300" />
        <MiniStat label="Healthy" value={summary.healthy ?? '—'} color="text-emerald-400" />
        <MiniStat label="Overstock" value={summary.overstock ?? '—'} color="text-violet-300" />
        <MiniStat
          label="Recommended PO"
          value={
            summary.total_recommended_order_units != null
              ? `${summary.total_recommended_order_units} u ($${Math.round(summary.total_recommended_order_cost || 0).toLocaleString()})`
              : '—'
          }
          color="text-sky-300"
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
            placeholder="Search by Part ID (e.g. SP-001), name, SKU, or supplier..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>
          <select
            value={classification}
            onChange={(e) => setClassification(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            {CLASSIFICATIONS.map((c) => (
              <option key={c} value={c}>
                Status: {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table + Selected Part Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 industrial-card rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-sky-400" />
              Spare Parts Catalog ({inventory?.total_filtered ?? 0} shown)
            </span>
            {loading && <span className="text-[11px] text-sky-400">Updating...</span>}
          </div>
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 sticky top-0 z-10 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Part</th>
                  <th className="px-3 py-2.5 font-medium">Avail / Res / PO</th>
                  <th className="px-3 py-2.5 font-medium">Lead Time</th>
                  <th className="px-3 py-2.5 font-medium">ML Demand/d</th>
                  <th className="px-3 py-2.5 font-medium">ROP</th>
                  <th className="px-3 py-2.5 font-medium">Order Qty</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {inventory?.items?.map((item) => {
                  const isSelected = selectedPart?.part_id === item.part_id
                  return (
                    <tr
                      key={item.part_id}
                      onClick={() => setSelectedPart(item)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-sky-500/15' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-white">{item.part_id}</div>
                        <div className="text-[11px] text-slate-400 max-w-[200px] truncate">{item.name}</div>
                        <div className="text-[10px] text-slate-500">{item.category}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        <span className="text-white font-semibold">{item.available_stock}</span>
                        <span className="text-slate-500"> / {item.reserved_stock} / {item.on_order}</span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-300">{item.lead_time_days}d</td>
                      <td className="px-3 py-2.5 font-mono text-sky-300">{item.ml_average_daily_demand}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-200">{item.reorder_point}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-white">
                        {item.recommended_order_qty > 0 ? `+${item.recommended_order_qty}` : '0'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={item.classification} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Part Inspector */}
        <div className="industrial-card rounded-xl p-5 space-y-4 sticky top-5">
          {selectedPart ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-sky-400">{selectedPart.part_id} • {selectedPart.sku}</div>
                  <h3 className="text-base font-bold text-white mt-0.5">{selectedPart.name}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {selectedPart.supplier_name} ({selectedPart.lead_time_days}d lead time)
                  </div>
                </div>
                <StatusBadge label={selectedPart.classification} />
              </div>

              {/* Explanation Box */}
              <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3 text-xs text-slate-200 leading-relaxed">
                <div className="flex items-center gap-1.5 text-sky-300 font-semibold mb-1">
                  <Info className="w-3.5 h-3.5" />
                  Reorder Decision Explanation
                </div>
                {selectedPart.explanation}
              </div>

              {/* Key Numbers */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Reorder Point</div>
                  <div className="font-mono font-bold text-white text-sm">{selectedPart.reorder_point} units</div>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Recommended Order</div>
                  <div className="font-mono font-bold text-sky-300 text-sm">
                    {selectedPart.recommended_order_qty} units (${selectedPart.estimated_order_cost.toLocaleString()})
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Safety Stock</div>
                  <div className="font-mono font-semibold text-white">{selectedPart.safety_stock} units</div>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
                  <div className="text-slate-400 text-[11px]">Coverage Days</div>
                  <div className="font-mono font-semibold text-white">{selectedPart.coverage_days} days</div>
                </div>
              </div>

              {/* Part Forecast Chart */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                    ML Demand Forecast
                  </span>
                  <div className="flex gap-1 bg-slate-900 p-0.5 rounded border border-slate-800">
                    {[7, 14, 30].map((h) => (
                      <button
                        key={h}
                        onClick={() => setHorizon(h)}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                          horizon === h ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {h}d
                      </button>
                    ))}
                  </div>
                </div>

                {partForecast && (
                  <div className="text-[11px] text-slate-400 mb-2">
                    {horizon}d Total: <span className="text-sky-300 font-semibold">{partForecast.total_predicted_demand}</span> | MAE:{' '}
                    <span className="text-emerald-400">{partForecast.mae}</span> vs Baseline{' '}
                    <span>{partForecast.baseline_mae}</span>
                    {forecastLoading && <span className="ml-2 text-sky-400">Loading...</span>}
                  </div>
                )}

                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e6e8e1" />
                      <XAxis dataKey="date" tick={{ fill: '#777c72', fontSize: 10 }} />
                      <YAxis tick={{ fill: '#777c72', fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e5e7e1',
                          color: '#292b26',
                          borderRadius: '8px',
                          fontSize: '11px',
                        }}
                      />
                      <Line type="monotone" dataKey="actual" name="Actual" stroke="#8a9082" strokeWidth={1.5} dot={false} connectNulls={false} />
                      <Area type="monotone" dataKey="predicted" name="RF Forecast" stroke="#a8c72d" fill="#a8c72d" fillOpacity={0.2} strokeWidth={2} connectNulls={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 py-8 text-center">Select a spare part to inspect forecast & reorder math.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function MiniStat({ label, value, color = 'text-white' }) {
  return (
    <div className="industrial-card rounded-lg p-3">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-sm font-bold mt-0.5 ${color}`}>{value}</div>
    </div>
  )
}
