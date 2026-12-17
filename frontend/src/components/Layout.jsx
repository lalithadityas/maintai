import React, { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  Bot,
  Cpu,
  LayoutDashboard,
  MessageSquare,
  Package,
  PanelLeft,
  Plus,
  Search,
  Server,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { api } from '../services/api'
import BackendWakeScreen from './BackendWakeScreen'

const MENU_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/machines', label: 'Machines', icon: Server },
  { to: '/anomaly-detection', label: 'Anomaly Detection', icon: Activity },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/inventory', label: 'Inventory', icon: Package },
]

const OPERATIONS_ITEMS = [
  { to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/copilot', label: 'AI Copilot', icon: Bot },
  { to: '/simulator', label: 'Simulator', icon: Sliders },
]

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/machines': 'Machines',
  '/anomaly-detection': 'Anomaly Detection',
  '/alerts': 'Alerts',
  '/inventory': 'Inventory',
  '/maintenance': 'Maintenance',
  '/copilot': 'AI Copilot',
  '/simulator': 'What-If Simulator',
}

export default function Layout({ children }) {
  const [health, setHealth] = useState(null)
  const [healthErr, setHealthErr] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('maintai-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const location = useLocation()
  const navigate = useNavigate()

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('maintai-sidebar-collapsed', String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  useEffect(() => {
    let active = true
    api
      .getHealth()
      .then((res) => {
        if (active) {
          setHealth(res)
          setHealthErr(false)
        }
      })
      .catch(() => {
        if (active) setHealthErr(true)
      })
    return () => {
      active = false
    }
  }, [])

  const pageTitle = PAGE_TITLES[location.pathname] || 'Dashboard'

  const handleQuickSearch = (e) => {
    e.preventDefault()
    const q = quickSearch.trim().toLowerCase()
    if (!q) return
    if (q.startsWith('m-') || /^m\d{3}$/.test(q)) {
      navigate('/machines')
    } else if (q.startsWith('sp-') || /^sp\d+/.test(q)) {
      navigate('/inventory')
    } else if (q.startsWith('wo-') || /^wo\d+/.test(q)) {
      navigate('/maintenance')
    } else {
      navigate('/copilot')
    }
    setQuickSearch('')
  }

  return (
    <div className="maintai-shell h-dvh overflow-hidden flex flex-col lg:flex-row bg-[#222321] text-slate-900">
      {/* Dark Charcoal Sidebar */}
      <aside
        data-collapsed={collapsed ? 'true' : 'false'}
        className={`w-full shrink-0 bg-[#222321] flex flex-col text-slate-300 transition-[width] duration-200 lg:h-full lg:min-h-0 lg:overflow-hidden ${
          collapsed ? 'lg:w-[92px]' : 'lg:w-[244px]'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`relative px-5 pt-5 pb-4 flex ${
            collapsed ? 'flex-col items-center gap-3' : 'items-center justify-center'
          }`}
        >
          <NavLink
            to="/"
            className="flex items-center gap-2.5 hover:opacity-90 transition-opacity"
            title="Back to Landing Page"
          >
            <div className="w-9 h-9 rounded-lg bg-white p-1 flex items-center justify-center shadow-sm shrink-0">
              <img src="/maintai-logo.png" alt="MaintAI" className="w-full h-full object-contain" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[15px] font-bold leading-tight tracking-tight text-white">MaintAI</div>
                <div className="text-[10px] leading-tight text-slate-400">
                  Maintenance
                  <br />
                  Intelligence
                </div>
              </div>
            )}
          </NavLink>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer ${
              collapsed ? '' : 'absolute right-8 top-1/2 -translate-y-1/2'
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="px-3 py-2 flex lg:flex-1 lg:min-h-0 lg:flex-col gap-5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto">
          <div>
            {!collapsed && (
              <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 hidden lg:block">
                Menu
              </div>
            )}
            <div className="flex lg:flex-col gap-1">
              {MENU_ITEMS.map(({ to, label, icon: Icon }) => (
                <SidebarLink key={to} to={to} label={label} Icon={Icon} collapsed={collapsed} />
              ))}
            </div>
          </div>

          <div>
            {!collapsed ? (
              <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 hidden lg:block">
                Operations
              </div>
            ) : (
              <div className="hidden lg:block border-t border-white/10 mx-2 mb-2" />
            )}
            <div className="flex lg:flex-col gap-1">
              {OPERATIONS_ITEMS.map(({ to, label, icon: Icon }) => (
                <SidebarLink key={to} to={to} label={label} Icon={Icon} collapsed={collapsed} />
              ))}
            </div>
          </div>
        </nav>

        {/* Bottom White ML Engine Card + User Profile */}
        <div className="mt-auto shrink-0 p-4 hidden lg:flex flex-col gap-4">
          {!collapsed ? (
            <div className="rounded-2xl bg-white p-4 text-slate-900 shadow-lg">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#222321] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[#d4f24b]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 leading-tight">
                    {health ? 'ML Engine Ready' : healthErr ? 'Backend Offline' : 'Connecting...'}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {health
                      ? `${health.dataset_counts?.spare_parts} SKUs • ${health.dataset_counts?.assets} Machines`
                      : 'FastAPI + Scikit-learn'}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1 text-[11px] text-slate-600">
                <div className="flex items-center justify-between">
                  <span>RandomForest</span>
                  <span className="font-semibold text-emerald-700">
                    {health?.models_loaded?.demand_forecaster ? 'Loaded' : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>IsolationForest</span>
                  <span className="font-semibold text-emerald-700">
                    {health?.models_loaded?.anomaly_detector ? 'Loaded' : '—'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/copilot')}
                className="mt-3 w-full py-2 rounded-xl bg-[#222321] hover:bg-[#333531] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Ask AI Copilot
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/copilot')}
              title={health ? 'ML Engine Ready — Open AI Copilot' : 'Open AI Copilot'}
              className="mx-auto w-9 h-9 rounded-xl bg-white text-[#222321] grid place-items-center shadow cursor-pointer hover:scale-105 transition-transform"
            >
              <Sparkles className="w-4 h-4 text-[#60770e]" />
            </button>
          )}

          <div className={`flex items-center gap-2.5 ${collapsed ? 'justify-center' : 'px-1'}`}>
            <div
              title="Lalith — Plant Operations Lead"
              className="w-9 h-9 rounded-full bg-[#d4f24b] text-[#1c1d1a] flex items-center justify-center text-xs font-bold shrink-0"
            >
              L
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">Lalith</div>
                <div className="text-[11px] text-slate-400 truncate">Plant Operations Lead</div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Rounded White Workspace Container */}
      <div className="maintai-workspace flex-1 flex flex-col min-w-0 min-h-0">
        {/* Clean Single-Row Top Bar */}
        <header className="dashboard-topbar min-h-[70px] shrink-0 px-3 sm:px-7 py-2 border-b border-[#eceee7] flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[#222321] truncate">
            {pageTitle}
          </h1>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <form
              onSubmit={handleQuickSearch}
              className="dashboard-search hidden md:flex items-center gap-2 h-10 w-56 lg:w-72 px-3.5 rounded-xl"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                aria-label="Search here"
                placeholder="Search here (M-104, SP-001)..."
                className="w-full bg-transparent outline-none text-xs"
              />
            </form>

            <NavLink
              to="/inventory"
              title="Filter Inventory"
              className="grid place-items-center w-10 h-10 rounded-xl border border-[#e6e8e1] bg-[#f7f8f5] hover:bg-[#eff1ea] text-slate-600 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </NavLink>

            <NavLink
              to="/alerts"
              title="Alerts Center"
              className="relative grid place-items-center w-10 h-10 rounded-xl border border-[#e6e8e1] bg-[#f7f8f5] hover:bg-[#eff1ea] text-slate-600 transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#f7f8f5]" />
            </NavLink>

            <NavLink
              to="/copilot"
              title="AI Copilot"
              className="hidden sm:grid place-items-center w-10 h-10 rounded-xl border border-[#e6e8e1] bg-[#f7f8f5] hover:bg-[#eff1ea] text-slate-600 transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
            </NavLink>

            <NavLink
              to="/simulator"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#222321] hover:bg-[#343631] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span>Simulate Shock</span>
              <span className="w-4 h-4 rounded-full bg-white text-[#222321] grid place-items-center">
                <Plus className="w-3 h-3" />
              </span>
            </NavLink>
          </div>
        </header>

        <main className={`maintai-main relative flex-1 min-h-0 w-full p-3 sm:p-6 ${location.pathname === '/copilot' ? 'copilot-main' : ''}`}>
          {location.pathname === '/dashboard' && <BackendWakeScreen />}
          {children}
        </main>
      </div>
    </div>
  )
}

function SidebarLink({ to, label, Icon, collapsed }) {
  return (
    <NavLink
      to={to}
      end={to === '/dashboard'}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `relative flex items-center ${
          collapsed ? 'lg:justify-center px-2.5' : 'gap-3 px-3'
        } py-2 rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap ${
          isActive
            ? 'text-[#222321] bg-white shadow-sm'
            : 'text-[#9b9e95] hover:text-white hover:bg-white/[0.04]'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="w-4 h-4 shrink-0" />
          <span className={collapsed ? 'lg:hidden' : ''}>{label}</span>
        </>
      )}
    </NavLink>
  )
}
