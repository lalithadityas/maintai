import React from 'react'

const STYLES = {
  Critical: 'bg-rose-50 text-rose-600 border-rose-200',
  'Critical shortage': 'bg-rose-50 text-rose-600 border-rose-200',
  'Shortage - Blocking': 'bg-rose-50 text-rose-600 border-rose-200',
  Shortage: 'bg-rose-50 text-rose-600 border-rose-200',
  Ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Emergency: 'bg-rose-50 text-rose-600 border-rose-200',
  Warning: 'bg-amber-50 text-amber-700 border-amber-200',
  'Low stock': 'bg-amber-50 text-amber-700 border-amber-200',
  'Partial / Low Buffer': 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Progress': 'bg-sky-50 text-sky-700 border-sky-200',
  Scheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'All Available': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Overstock: 'bg-violet-50 text-violet-700 border-violet-200',
}

export default function StatusBadge({ label, className = '' }) {
  const style = STYLES[label] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${style} ${className}`}
    >
      {label}
    </span>
  )
}
