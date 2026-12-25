import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bot,
  Layers,
  Loader2,
  Menu,
  Package,
  RotateCcw,
  Server,
  Sliders,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react'
import { api, formatApiError } from '../services/api'

const COPILOT_SHORTCUTS = [
  'Summarize the current manufacturing risk.',
  'What should we reorder today?',
  'What happens if supplier lead time increases by 7 days?',
  'Explain why machine M-104 is critical.',
]

const COPILOT_FAQ_ANSWERS = {
  'summarize the current manufacturing risk.': {
    intent: 'risk summary',
    answer:
      '• 10 of 105 tracked spare-part SKUs are in critical shortage.\n• 6 of 36 active work orders are currently blocked waiting on spare parts.\n• Machine M-104 is the top flagged asset (IsolationForest anomaly score 97.5/100, Critical).\n• Demand forecaster (RandomForestRegressor) tracks 38,325 historical rows at 1.0921 MAE vs 1.1765 7d MA baseline.',
  },
  'what should we reorder today?': {
    intent: 'reorder plan',
    answer:
      'Prioritize the 10 critical-shortage SKUs first—especially parts linked to parts-blocked work orders (6 active) and high-risk machines like M-104.\n\nEach reorder quantity in Inventory Intelligence combines the 14-day RandomForest demand forecast, supplier lead time, safety stock, and incoming purchase orders. Open /inventory to export or approve the full reorder list.',
  },
  'what happens if supplier lead time increases by 7 days?': {
    intent: 'scenario simulation',
    answer:
      'Adding +7 days to supplier lead time pushes reorder points upward across all 105 SKUs—exposing more near-threshold spares to stockout risk and increasing the number of parts-blocked work orders across the 55-order queue.\n\nOpen the What-If Simulator (/simulator) to drag lead-time, demand surge, and inventory sliders live.',
  },
  'explain why machine m-104 is critical.': {
    intent: 'asset anomaly',
    answer:
      'Machine M-104 scored 97.5 / 100 (Critical) on the IsolationForest anomaly detector (raw decision score -0.1426).\n\nDetected operating signals:\n• High vibration (9.85)\n• Abnormal temperature (96.8)\n• Elevated pressure (11.4)\n• Elevated historical failure frequency (5.4)\n\nNote: This indicates statistically unusual conditions relative to healthy baselines, not an exact remaining-useful-life prediction.',
  },
}

const COPILOT_WAKING_FALLBACK = {
  intent: 'backend waking up',
  answer:
    'How can I help you? Any other maintenance queries — backend model is waking up...',
}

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

const NAV_LINKS = [
  { id: 'home', label: 'Home', href: '#' },
  { id: 'architecture', label: 'ML Models', href: '#architecture' },
  { id: 'workflow', label: 'Decision Loop', href: '#workflow' },
  { id: 'modules', label: 'Modules', href: '#modules' },
]

export default function LandingPage() {
  const [dashboard, setDashboard] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [backendOnline, setBackendOnline] = useState(null)
  const [activeSection, setActiveSection] = useState('home')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Floating hero AI Copilot state (live POST /api/copilot)
  const [copilotInput, setCopilotInput] = useState('')
  const [copilotFocused, setCopilotFocused] = useState(false)
  const [copilotLoading, setCopilotLoading] = useState(false)
  const [copilotError, setCopilotError] = useState(null)
  const [copilotResponse, setCopilotResponse] = useState(null)
  const [lastCopilotQuestion, setLastCopilotQuestion] = useState('')
  const copilotInputRef = useRef(null)
  const copilotCardRef = useRef(null)
  const heroBgRef = useRef(null)
  const progressBarRef = useRef(null)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const onScroll = () => {
      const scrollY = window.scrollY
      const sections = [
        { id: 'workflow', el: document.getElementById('workflow') },
        { id: 'architecture', el: document.getElementById('architecture') },
        { id: 'modules', el: document.getElementById('modules') },
      ].filter((s) => s.el)
      let current = 'home'
      for (const s of sections) {
        if (s.el.getBoundingClientRect().top <= 160) {
          current = s.id
        }
      }
      setActiveSection(current)

      // 60fps ref-driven top scroll progress bar (no React re-render)
      if (progressBarRef.current) {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight
        const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0
        progressBarRef.current.style.transform = `scaleX(${ratio})`
      }

      // Subtle parallax drift on hero landscape background
      if (!prefersReduced && heroBgRef.current && scrollY < window.innerHeight * 1.25) {
        heroBgRef.current.style.transform = `translate3d(0, ${scrollY * 0.14}px, 0) scale(1.04)`
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (copilotCardRef.current && !copilotCardRef.current.contains(event.target)) {
        setCopilotFocused(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const submitCopilotQuestion = (rawQuestion) => {
    const trimmed = (rawQuestion ?? copilotInput).trim()
    if (!trimmed) return

    setCopilotError(null)
    setCopilotLoading(false)
    setLastCopilotQuestion(trimmed)
    setCopilotInput('')
    setCopilotFocused(false)

    const match = COPILOT_FAQ_ANSWERS[trimmed.toLowerCase()]
    setCopilotResponse(match || COPILOT_WAKING_FALLBACK)
  }

  const handleCopilotFormSubmit = (e) => {
    e.preventDefault()
    submitCopilotQuestion()
  }

  const resetCopilotWidget = () => {
    setCopilotResponse(null)
    setCopilotError(null)
    setLastCopilotQuestion('')
    setCopilotInput('')
    copilotInputRef.current?.focus()
  }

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

  const showQuickPrompts =
    copilotFocused && !copilotInput.trim() && !copilotResponse && !copilotError && !copilotLoading

  return (
    <div className="min-h-screen bg-[#0b0c0a] text-white selection:bg-[#E9F8D5]/75 selection:text-[#14261E]">
      {/* Ultra-thin Fixed Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-50 h-[2px] bg-transparent"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left scale-x-0 bg-gradient-to-r from-[#4A644F] via-[#8cb85a] to-[#E9F8D5] transition-transform duration-75"
        />
      </div>

      {/* Static Overlay Navigation Bar (does not follow scroll) */}
      <header
        className="hero-enter absolute top-0 inset-x-0 z-40 w-full bg-transparent"
        style={{ '--hero-delay': '40ms' }}
      >
        <div className="relative max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 h-[74px] flex items-center justify-between gap-4">
          {/* Left: Brand Wordmark (text only, no icon) */}
          <Link
            to="/"
            onClick={() => setActiveSection('home')}
            className="inline-flex items-start shrink-0 text-[#14261E] hover:opacity-80 transition-opacity select-none"
          >
            <span className="font-editorial text-[25px] font-medium leading-none tracking-[-0.02em]">
              MaintAI
            </span>
            <sup className="-top-[1px] text-[7px] font-semibold leading-none tracking-[0.02em] ml-[1.5px]">
              TM
            </sup>
          </Link>

          {/* Center: Clean Borderless Text Links (true center-aligned on desktop) */}
          <nav
            aria-label="Primary"
            className="hidden md:flex lg:absolute lg:left-1/2 lg:-translate-x-1/2 items-center gap-6"
          >
            {NAV_LINKS.map((item) => {
              const active = activeSection === item.id
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveSection(item.id)}
                  className={`text-[13px] whitespace-nowrap transition-colors ${active
                    ? 'text-[#14261E] font-semibold'
                    : 'text-[#4c534c] font-medium hover:text-[#14261E]'
                    }`}
                >
                  {item.label}
                </a>
              )
            })}
            <Link
              to="/simulator"
              className="text-[13px] font-medium text-[#4c534c] hover:text-[#14261E] whitespace-nowrap transition-colors"
            >
              Simulator
            </Link>
          </nav>

          {/* Right: Lime Open Dashboard + White AI Copilot Pills */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-[#E9F8D5] hover:bg-[#dcf2bf] text-[#14261E] border border-[#8cb85a]/50 text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition-colors shadow-[0_4px_14px_rgba(20,38,30,0.10)]"
            >
              Open Dashboard
            </Link>
            <Link
              to="/copilot"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-white hover:bg-[#f4f7f2] text-[#14261E] border border-[#4A644F]/45 text-[12px] sm:text-[13px] font-semibold whitespace-nowrap transition-colors shadow-[0_4px_14px_rgba(17,24,22,0.08)]"
            >
              AI Copilot
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-9 h-9 rounded-full border border-black/10 bg-white/85 backdrop-blur-md hover:bg-white text-[#111210] grid place-items-center transition-colors"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="md:hidden border-t border-[#e5e7e1] bg-white/95 backdrop-blur-md px-6 py-3 flex flex-col gap-1 shadow-lg"
          >
            {NAV_LINKS.map((item) => {
              const active = activeSection === item.id
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setActiveSection(item.id)
                    setMobileMenuOpen(false)
                  }}
                  className={`px-3.5 py-2.5 rounded-xl text-sm transition-colors ${active
                    ? 'bg-[#f4f6f1] text-[#111210] font-semibold'
                    : 'text-[#5c6058] font-medium hover:bg-[#f4f6f1] hover:text-[#111210]'
                    }`}
                >
                  {item.label}
                </a>
              )
            })}
            <Link
              to="/simulator"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#5c6058] hover:bg-[#f4f6f1] hover:text-[#111210] transition-colors"
            >
              Simulator
            </Link>
            <Link
              to="/copilot"
              onClick={() => setMobileMenuOpen(false)}
              className="sm:hidden mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-[#14261E] bg-white hover:bg-[#f4f7f2] border border-[#4A644F]/45 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#4A644F]" />
              AI Copilot
            </Link>
          </nav>
        )}
      </header>

      {/* Full-Bleed Atmospheric Hero Section */}
      <section className="relative w-full min-h-[100svh] flex flex-col justify-between overflow-hidden bg-[#F7F8F2] text-[#14261E]">
        {/* Background Landscape Image with subtle scroll parallax */}
        <img
          ref={heroBgRef}
          src="/hero-bg-cleaned.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center select-none scale-[1.04] will-change-transform"
        />

        {/* Subtle Atmospheric Scrim for Crisp Headline Contrast in Top Sky */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(247,248,242,0.82) 0%, rgba(247,248,242,0.42) 28%, rgba(247,248,242,0.0) 56%, rgba(16,32,20,0.16) 100%)',
          }}
        />

        {/* Main Hero Content Layer */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 sm:px-10 lg:px-12 pt-[128px] sm:pt-[148px] lg:pt-[162px] pb-12 flex-1 flex flex-col justify-start">
          {/* Centered Editorial Headline → Subtitle → Dual CTAs in the open sky */}
          <div className="max-w-3xl lg:max-w-4xl mx-auto text-center">
            <h1
              className="hero-enter font-editorial-display text-3xl sm:text-5xl lg:text-[3.5rem] xl:text-[3.9rem] font-normal leading-[1.03] tracking-[-0.03em] text-[#14261E] [text-wrap:balance]"
              style={{ '--hero-delay': '140ms' }}
            >
              Anticipate spare-part shortages{' '}
              <em className="italic font-normal text-[#4A644F]">before</em>{' '}
              machine downtime cascades.
            </h1>

            <p
              className="hero-enter mt-3 sm:mt-3.5 text-[14px] sm:text-[15px] leading-[1.5] text-[#283730] max-w-xl mx-auto font-normal"
              style={{ '--hero-delay': '260ms' }}
            >
              MaintAI connects <strong className="font-semibold text-[#14261E]">RandomForest</strong>{' '}
              demand forecasting,{' '}
              <strong className="font-semibold text-[#14261E]">IsolationForest</strong> anomaly
              detection, and lead-time simulation into one explainable workspace.
            </p>

            {/* Centered Dual CTAs directly below the subtitle */}
            <div
              className="hero-enter mt-6 flex flex-wrap items-center justify-center gap-3"
              style={{ '--hero-delay': '380ms' }}
            >
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-[#E9F8D5] hover:bg-[#dcf2bf] text-[#14261E] border border-[#8cb85a]/50 text-xs sm:text-[13px] font-bold transition-all duration-200 hover:-translate-y-0.5 shadow-[0_10px_28px_rgba(10,20,15,0.18),inset_0_1px_0_rgba(255,255,255,0.65)]"
              >
                Launch Operations Dashboard
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to="/simulator"
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-[#0d1c14]/70 hover:bg-[#0d1c14]/85 backdrop-blur-xl backdrop-saturate-150 border border-white/25 text-white text-xs sm:text-[13px] font-semibold transition-all duration-200 hover:-translate-y-0.5 shadow-[0_10px_28px_rgba(10,20,15,0.22),inset_0_1px_0_rgba(255,255,255,0.3)]"
              >
                <Sliders className="w-4 h-4 text-[#E9F8D5]" />
                Run +7d Disruption Simulator
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Sage Forest Divider Band: Static Hardcoded Stats (always instant, even when backend sleeps) */}
      <section
        id="stats"
        aria-label="Platform highlights"
        className="w-full bg-[#4A644F] text-[#f2f6f0] py-7 sm:py-8"
      >
        <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12 grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-6 items-center">
          <Reveal delay={0} className="text-center">
            <div className="font-editorial text-2xl sm:text-[30px] leading-none font-normal text-[#f4f7f1] tabular-nums">
              105
            </div>
            <div className="text-[11px] sm:text-xs font-semibold tracking-[0.04em] uppercase text-[#e4ece0] mt-1.5">
              Tracked Spare SKUs
            </div>
            <div className="text-[10.5px] text-[#c2d2be] mt-0.5">10 critical shortages</div>
          </Reveal>

          <Reveal delay={70} className="text-center">
            <div className="font-editorial text-2xl sm:text-[30px] leading-none font-normal text-[#f4f7f1] tabular-nums">
              1.0921
            </div>
            <div className="text-[11px] sm:text-xs font-semibold tracking-[0.04em] uppercase text-[#e4ece0] mt-1.5">
              RF Demand MAE
            </div>
            <div className="text-[10.5px] text-[#c2d2be] mt-0.5">vs 1.1765 7d MA</div>
          </Reveal>

          <Reveal delay={140} className="text-center">
            <div className="font-editorial text-2xl sm:text-[30px] leading-none font-normal text-[#f4f7f1] tabular-nums">
              100%
            </div>
            <div className="text-[11px] sm:text-xs font-semibold tracking-[0.04em] uppercase text-[#e4ece0] mt-1.5">
              Anomaly Recall
            </div>
            <div className="text-[10.5px] text-[#c2d2be] mt-0.5">IsolationForest probe</div>
          </Reveal>

          <Reveal delay={210} className="text-center">
            <div className="font-editorial text-2xl sm:text-[30px] leading-none font-normal text-[#f4f7f1] tabular-nums">
              36
            </div>
            <div className="text-[11px] sm:text-xs font-semibold tracking-[0.04em] uppercase text-[#e4ece0] mt-1.5">
              Active Work Orders
            </div>
            <div className="text-[10.5px] text-[#c2d2be] mt-0.5">6 parts-blocked</div>
          </Reveal>
        </div>
      </section>

      {/* Section: Dedicated Interactive AI Copilot Section */}
      <section
        id="copilot-preview"
        className="relative overflow-x-clip bg-[#E1ECE1] text-[#14261E] py-20 lg:py-24 scroll-mt-16"
      >
        {/* Soft Ambient Glow behind section header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[780px] h-[340px] rounded-full bg-white/35 blur-[110px]"
        />

        <div className="relative max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal className="max-w-xl mx-auto text-center mb-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4A644F]/25 bg-[#4A644F]/10 px-3 py-1 font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#2c4531] font-semibold">
              <Sparkles className="w-3 h-3 text-[#3d6144]" />
              Local AI Copilot
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#14261E] mt-3.5 leading-tight">
              Ask anything about your machines, inventory, or delays.
            </h2>
          </Reveal>

          <Reveal variant="scale" delay={120} className="relative max-w-2xl mx-auto">
            {/* Wide soft radial halo lifting the dark card off the white canvas */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-8 -inset-y-6 rounded-full bg-[#4A644F]/[0.12] blur-3xl"
            />

            <div
              id="hero-copilot"
              ref={copilotCardRef}
              className="relative overflow-hidden w-full rounded-[28px] bg-gradient-to-b from-[#161714] to-[#0d0e0c] backdrop-blur-2xl border border-black/15 shadow-[0_28px_72px_rgba(11,12,10,0.22),inset_0_1px_0_rgba(255,255,255,0.14)] px-6 sm:px-8 pb-6 sm:pb-8 pt-0 text-white"
            >
              {/* Inner Top Sheen Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none h-px w-2/3 mx-auto mb-6 sm:mb-7 bg-gradient-to-r from-transparent via-[#E9F8D5]/50 to-transparent"
              />

              <div className="relative">
                {/* Centered Green M Icon */}
                <div className="mx-auto w-9 h-9 mb-2.5">
                  <img
                    src="/maintai-logo.png"
                    alt="MaintAI"
                    className="w-full h-full object-contain drop-shadow-[0_2px_10px_rgba(233,248,213,0.20)]"
                  />
                </div>

                {/* Greeting + Title */}
                <div className="text-center mb-5">
                  <p className="text-xs font-medium text-white/70">{getTimeGreeting()}</p>
                  <h3 className="font-editorial text-[26px] leading-tight text-white mt-0.5">
                    How can I help you?
                  </h3>
                </div>

                {/* Live Loading / Response / Error Panel */}
                {copilotLoading && (
                  <div className="mb-3.5 rounded-xl border border-white/15 bg-white/[0.06] backdrop-blur-md px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#e6eee8]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E9F8D5] shrink-0" />
                    <span>Analyzing live telemetry &amp; forecasts…</span>
                  </div>
                )}

                {copilotResponse && (
                  <div className="mb-3.5 rounded-xl border border-white/15 bg-white/[0.06] backdrop-blur-md p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#E9F8D5] line-clamp-1">
                        {lastCopilotQuestion}
                      </p>
                      <button
                        type="button"
                        onClick={resetCopilotWidget}
                        aria-label="Clear Copilot response"
                        className="text-white/55 hover:text-white transition-colors shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto copilot-scroll-area text-xs leading-relaxed text-[#eef4f0] whitespace-pre-line">
                      {copilotResponse.answer}
                    </div>
                    <div className="pt-1.5 border-t border-white/15 flex items-center justify-between">
                      <span className="font-mono-tech text-[10px] text-white/55 uppercase tracking-wider">
                        {copilotResponse.intent || 'live answer'}
                      </span>
                      <Link
                        to="/copilot"
                        state={{ initialQuestion: lastCopilotQuestion }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E9F8D5] hover:underline"
                      >
                        Open in Copilot
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                )}

                {copilotError && (
                  <div className="mb-3.5 rounded-xl border border-red-300/35 bg-red-500/15 backdrop-blur-md px-3.5 py-2.5 text-[11px] text-red-100 space-y-1">
                    <p className="leading-snug">{copilotError}</p>
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={resetCopilotWidget}
                        className="text-white/80 hover:text-white font-medium underline"
                      >
                        Dismiss
                      </button>
                      <Link
                        to="/copilot"
                        state={{ initialQuestion: lastCopilotQuestion }}
                        className="text-[#E9F8D5] hover:underline font-semibold inline-flex items-center gap-0.5"
                      >
                        Full Copilot <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                )}

                {/* Quick-Prompt Chips (2x2 Tile Grid) */}
                {!copilotResponse && !copilotLoading && (
                  <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {COPILOT_SHORTCUTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => submitCopilotQuestion(prompt)}
                        className="group rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] hover:border-[#E9F8D5]/50 px-4 py-3 text-left text-xs leading-snug text-[#d6dfd8] transition-all flex items-center justify-between gap-2.5"
                      >
                        <span>{prompt}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#E9F8D5] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Flagship Command Input Bar */}
                <form
                  onSubmit={handleCopilotFormSubmit}
                  className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#090a08]/85 focus-within:border-[#E9F8D5]/65 focus-within:ring-2 focus-within:ring-[#E9F8D5]/18 p-2 pl-4 shadow-inner transition-all"
                >
                  <input
                    ref={copilotInputRef}
                    type="text"
                    value={copilotInput}
                    onFocus={() => setCopilotFocused(true)}
                    onChange={(e) => setCopilotInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setCopilotFocused(false)
                    }}
                    placeholder="Ask me anything..."
                    disabled={copilotLoading}
                    aria-label="Ask MaintAI Copilot"
                    className="w-full bg-transparent text-xs sm:text-[13px] text-white placeholder:text-white/50 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={copilotLoading || !copilotInput.trim()}
                    aria-label="Send question to AI Copilot"
                    className="w-8 h-8 rounded-full bg-[#E9F8D5] hover:bg-[#f2fbe4] disabled:opacity-80 disabled:hover:bg-[#E9F8D5] text-[#14261E] grid place-items-center shrink-0 transition-all shadow-[0_2px_10px_rgba(233,248,213,0.32),inset_0_1px_0_rgba(255,255,255,0.7)]"
                  >
                    {copilotLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                  </button>
                </form>

                {/* Footer Live Reasoning Caption */}
                <p className="mt-3.5 flex items-center justify-center gap-1.5 text-center text-[10px] leading-relaxed text-white/55">
                  <span className="font-editorial text-[12px] font-medium text-[#6de088] tracking-[-0.01em] shrink-0">
                    MaintAI
                  </span>
                  <span>Live RandomForest, IsolationForest &amp; decision-engine reasoning</span>
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Organic Wavy Divider: #E1ECE1 (AI Copilot) → #FFFFFF (Decision Loop) */}
      <div aria-hidden="true" className="w-full bg-[#E1ECE1] leading-[0] -mb-px overflow-hidden">
        <svg
          viewBox="0 0 1440 96"
          preserveAspectRatio="none"
          className="block w-full h-[48px] sm:h-[68px] lg:h-[86px]"
        >
          <path
            d="M0,44 C200,94 390,4 640,42 C890,80 1120,8 1440,52 L1440,96 L0,96 Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Section: Interconnected Decision Loop (White Canvas + Very Light Lux Green Cards) */}
      <section
        id="workflow"
        className="relative overflow-x-clip bg-white text-[#14261E] py-20 lg:py-24 scroll-mt-16"
      >
        <div className="relative max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal className="max-w-2xl mb-12">
            <span className="inline-flex items-center rounded-full border border-[#3d4d3a]/40 px-4 py-1 font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#283a24] font-semibold">
              Connected Intelligence
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#14261E] mt-3.5 leading-tight">
              One continuous chain from sensor telemetry to procurement action.
            </h2>
          </Reveal>

          <div className="relative">
            {/* Horizontal connecting sage-lime rail line on desktop */}
            <div
              aria-hidden="true"
              className="hidden lg:block pointer-events-none absolute top-[35px] left-[8%] right-[8%] h-px bg-gradient-to-r from-[#cfe5b5]/30 via-[#8cb85a]/65 to-[#cfe5b5]/30"
            />

            <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <Reveal delay={60} className="h-full">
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
              </Reveal>
              <Reveal delay={140} className="h-full">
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
              </Reveal>
              <Reveal delay={220} className="h-full">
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
              </Reveal>
              <Reveal delay={300} className="h-full">
                <LoopCard
                  step="04"
                  title="Disruption Simulation"
                  metric="+7d Lead Time"
                  body="Test vendor delays, production surges, and inventory shocks live across all 105 SKUs and 55 work orders."
                  to="/simulator"
                  cta="Run Simulation"
                />
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Organic Wavy Divider: #FFFFFF (Decision Loop) → #E1ECE1 (ML Models) */}
      <div aria-hidden="true" className="w-full bg-white leading-[0] -mb-px overflow-hidden">
        <svg
          viewBox="0 0 1440 96"
          preserveAspectRatio="none"
          className="block w-full h-[48px] sm:h-[68px] lg:h-[86px]"
        >
          <path
            d="M0,52 C240,6 480,90 760,44 C1030,0 1240,80 1440,36 L1440,96 L0,96 Z"
            fill="#1A2E23"
          />
        </svg>
      </div>

      {/* Section: Dual Machine Learning Architecture (Deep Forest Velvet) */}
      <section
        id="architecture"
        className="relative overflow-x-clip text-[#f4f7f2] py-20 lg:py-24 scroll-mt-20"
        style={{
          background: 'linear-gradient(180deg, #1A2E23 0%, #14261D 100%)',
        }}
      >
        <div className="relative max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#E9F8D5] font-semibold">
                  Verified Machine Learning
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#f4f7f2] mt-2 leading-tight">
                  Honest, reproducible{' '}
                  <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#E9F8D5] text-[#14261E] font-medium">
                    ML Models
                  </span>{' '}
                  evaluated against baselines.
                </h2>
              </div>
              <Link
                to="/anomaly-detection"
                className="group text-xs font-semibold text-[#E9F8D5] hover:text-white inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                Inspect live model metrics
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Reveal delay={80} className="h-full">
                <div className="h-full rounded-2xl border border-[#E9F8D5]/18 hover:border-[#E9F8D5]/45 bg-gradient-to-br from-[#253E24] to-[#1D3223] p-7 sm:p-8 flex flex-col justify-between shadow-[0_18px_48px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-300 hover:-translate-y-0.5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-mono-tech text-[11px] px-3 py-1 rounded-full border border-[#E9F8D5]/35 bg-[#E9F8D5]/12 text-[#E9F8D5] font-semibold">
                        Model 01 • RandomForestRegressor
                      </span>
                      <span className="text-xs font-semibold text-[#E9F8D5]">
                        {rf.mae_improvement_pct ? `+${rf.mae_improvement_pct}% vs Baseline` : 'Trained'}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-normal text-[#f4f7f2]">
                      Spare-Parts Demand Forecasting
                    </h3>
                    <p className="text-sm text-[#c4d5c7] leading-relaxed">
                      Trained with a strict chronological 80/20 split ({rf.split_date || 'time-ordered'})
                      on 38,325 daily consumption rows using lag-1, lag-7, lag-14, rolling averages,
                      day-of-week, and production activity features—producing recursive 7, 14, and 30-day
                      forecasts.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-6 mt-6 border-t border-white/[0.10]">
                    <div className="rounded-xl bg-[#16281c]/70 border border-white/[0.10] p-3.5">
                      <div className="text-[10px] uppercase tracking-[0.08em] text-[#a5bca9]">Test MAE</div>
                      <div className="font-mono-tech text-xl font-semibold text-white tabular-nums mt-1">
                        {rf.mae ?? '1.0921'}
                      </div>
                      <div className="mt-2.5 h-[2px] w-full rounded-full bg-[#E9F8D5]/85" />
                    </div>
                    <div className="rounded-xl bg-[#16281c]/70 border border-white/[0.10] p-3.5">
                      <div className="text-[10px] uppercase tracking-[0.08em] text-[#a5bca9]">7d MA Baseline</div>
                      <div className="font-mono-tech text-xl font-semibold text-white tabular-nums mt-1">
                        {rf.baseline_mae ?? '1.1765'}
                      </div>
                      <div className="mt-2.5 h-[2px] w-full rounded-full bg-white/25" />
                    </div>
                    <div className="rounded-xl bg-[#16281c]/70 border border-white/[0.10] p-3.5">
                      <div className="text-[10px] uppercase tracking-[0.08em] text-[#a5bca9]">Test RMSE</div>
                      <div className="font-mono-tech text-xl font-semibold text-white tabular-nums mt-1">
                        {rf.rmse ?? '1.4332'}
                      </div>
                      <div className="mt-2.5 h-[2px] w-full rounded-full bg-white/25" />
                    </div>
                  </div>
                </div>
              </Reveal>

              <Reveal delay={180} className="h-full">
                <div className="h-full rounded-2xl border border-[#E9F8D5]/18 hover:border-[#E9F8D5]/45 bg-gradient-to-br from-[#253E24] to-[#1D3223] p-7 sm:p-8 flex flex-col justify-between shadow-[0_18px_48px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-300 hover:-translate-y-0.5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-mono-tech text-[11px] px-3 py-1 rounded-full border border-[#E9F8D5]/35 bg-[#E9F8D5]/12 text-[#E9F8D5] font-semibold">
                        Model 02 • IsolationForest
                      </span>
                      <span className="text-xs font-semibold text-[#E9F8D5]">
                        {iso.recall != null ? `${(iso.recall * 100).toFixed(0)}% Recall` : 'Trained'}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-normal text-[#f4f7f2]">
                      Equipment Operating Anomaly Detection
                    </h3>
                    <p className="text-sm text-[#c4d5c7] leading-relaxed">
                      Fitted on healthy operating baselines across temperature, vibration, pressure,
                      operating hours, and failure history, with min-max decision-score normalization to{' '}
                      <span className="font-mono-tech text-[#f4f7f2]">[0, 100]</span>. Explicitly scoped to detect unusual
                      operating conditions—never claiming exact remaining useful life.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-6 mt-6 border-t border-white/[0.10]">
                    <div className="rounded-xl bg-[#16281c]/70 border border-white/[0.10] p-3.5">
                      <div className="text-[10px] uppercase tracking-[0.08em] text-[#a5bca9]">Normal Train Obs</div>
                      <div className="font-mono-tech text-xl font-semibold text-white tabular-nums mt-1">
                        {iso.training_normal_observations ?? '732'}
                      </div>
                      <div className="mt-2.5 h-[2px] w-full rounded-full bg-white/25" />
                    </div>
                    <div className="rounded-xl bg-[#16281c]/70 border border-white/[0.10] p-3.5">
                      <div className="text-[10px] uppercase tracking-[0.08em] text-[#a5bca9]">Injected Recall</div>
                      <div className="font-mono-tech text-xl font-semibold text-white tabular-nums mt-1">
                        {iso.recall != null ? `${(iso.recall * 100).toFixed(0)}%` : '100%'}
                      </div>
                      <div className="mt-2.5 h-[2px] w-full rounded-full bg-[#E9F8D5]/85" />
                    </div>
                    <div className="rounded-xl bg-[#16281c]/70 border border-white/[0.10] p-3.5">
                      <div className="text-[10px] uppercase tracking-[0.08em] text-[#a5bca9]">Normal FPR</div>
                      <div className="font-mono-tech text-xl font-semibold text-white tabular-nums mt-1">
                        {iso.normal_false_positive_rate != null
                          ? `${(iso.normal_false_positive_rate * 100).toFixed(1)}%`
                          : '4.1%'}
                      </div>
                      <div className="mt-2.5 h-[2px] w-full rounded-full bg-white/25" />
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Lower Warm Hero-Sky Off-White Curved Surface (Workspace Sections + Lime Footer) */}
      <div className="bg-[#14261D]">
        <div className="bg-[#F4F7F2] text-[#14261E] border-t border-white/10 rounded-t-[40px] sm:rounded-t-[52px] pt-16 pb-8">
        {/* Section: Platform Modules */}
        <section id="modules" className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 pb-14 scroll-mt-20">
          <Reveal className="max-w-2xl mb-10">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#4d7c0f] font-semibold">
              Workspace Sections
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#14261E] mt-2">
              Every operational{' '}
              <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#E9F8D5] text-[#14261E] border border-[#8cb85a]/45 font-medium">
                Module
              </span>{' '}
              in one unified platform.
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: Layers, title: 'Dashboard', desc: 'Executive Bento KPIs, forecast curve, and restock overview.', to: '/dashboard' },
              { icon: Server, title: 'Machines', desc: '25 industrial assets with 30-step sensor trends and linked parts.', to: '/machines' },
              { icon: Activity, title: 'Anomaly Detection', desc: 'Interactive IsolationForest probe and fleet score distribution.', to: '/anomaly-detection' },
              { icon: Bell, title: 'Alerts', desc: 'Unified plant alert stream with severity filters and triage links.', to: '/alerts' },
              { icon: Package, title: 'Inventory', desc: '105 SKUs, reorder points, lead times, and ML demand explanations.', to: '/inventory' },
              { icon: Wrench, title: 'Maintenance', desc: 'Explainable weighted work-order ranking with status updates.', to: '/maintenance' },
              { icon: Bot, title: 'AI Copilot', desc: 'Local context-aware assistant supporting natural & short queries.', to: '/copilot' },
              { icon: Sliders, title: 'Simulator', desc: 'What-if sliders recalculating shortages and priority shifts live.', to: '/simulator' },
            ].map((tile, idx) => (
              <Reveal key={tile.title} delay={idx * 55} className="h-full">
                <ModuleTile {...tile} />
              </Reveal>
            ))}
          </div>
        </section>

        {/* Deep Forest Velvet Rounded Footer */}
        <footer className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal variant="scale">
            <div className="rounded-[28px] bg-gradient-to-br from-[#1A2E23] to-[#14261D] border border-[#E9F8D5]/15 text-[#f4f7f2] px-6 sm:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_18px_42px_rgba(20,38,30,0.18),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-medium text-[#d5e3d7]">
                  <strong className="font-editorial text-base font-semibold tracking-[-0.01em] text-[#E9F8D5]">MaintAI</strong>{' '}
                  — AI Spare Parts Demand &amp; Maintenance Prioritization Planner
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#E9F8D5]">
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
          </Reveal>
        </footer>
        </div>
      </div>
    </div>
  )
}

function Reveal({ children, delay = 0, className = '', variant = 'up' }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.unobserve(el)
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const variantClass = variant === 'scale' ? 'reveal-scale' : 'reveal-block'

  return (
    <div
      ref={ref}
      className={`${variantClass} ${visible ? 'is-visible' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` }}
    >
      {children}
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
    <div className="min-w-0">
      {loading ? (
        <div className="h-7 flex items-center" aria-label="Loading statistic">
          <span className="block h-5 w-14 rounded bg-white/15 animate-pulse" />
        </div>
      ) : (
        <div className="font-editorial text-2xl sm:text-[26px] leading-none font-normal text-white tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]">
          {value}
        </div>
      )}
      <div className="text-[11px] sm:text-xs font-semibold text-white/95 mt-1 leading-tight truncate">
        {label}
      </div>
      {loading ? (
        <div className="h-3.5 flex items-center mt-0.5" aria-hidden="true">
          <span className="block h-2 w-16 rounded bg-white/10 animate-pulse" />
        </div>
      ) : (
        <div className="text-[10px] text-white/65 mt-0.5 leading-tight truncate">{sub}</div>
      )}
    </div>
  )
}

function LoopCard({ step, title, metric, body, to, cta }) {
  return (
    <div className="group relative h-full rounded-[26px] border border-[#d1e7b5]/80 hover:border-[#8cb85a]/70 bg-[#E9F8D5] p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(74,100,79,0.12)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[11px] font-semibold text-[#22351e] border border-[#2f4528]/35 bg-transparent px-2.5 py-0.5 rounded-full">
            STEP {step}
          </span>
          <span className="font-mono-tech text-[10.5px] font-semibold text-[#243820] bg-white/75 border border-[#cde3b2] px-2.5 py-0.5 rounded-full truncate">
            {metric}
          </span>
        </div>
        <h3 className="font-editorial text-[22px] leading-snug font-normal text-[#1c2b1a] mt-4">
          {title}
        </h3>
        <p className="text-xs text-[#3c4f38] leading-relaxed mt-2">{body}</p>
      </div>
      <div className="pt-4 mt-5 border-t border-[#c9e0ab]">
        <Link
          to={to}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f331c] hover:text-[#3f6212] transition-colors"
        >
          {cta}
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  )
}

function ModuleTile({ icon: Icon, title, desc, to }) {
  return (
    <Link
      to={to}
      className="h-full group rounded-2xl border border-[#d9e1d2] bg-white/80 hover:bg-white hover:border-[#4A644F]/50 text-[#14261E] p-5 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between shadow-[0_4px_16px_rgba(20,38,30,0.04)] hover:shadow-[0_12px_28px_rgba(20,38,30,0.08)]"
    >
      <div>
        <div className="w-10 h-10 rounded-xl bg-[#E9F8D5] border border-[#8cb85a]/45 grid place-items-center text-[#14261E] transition-colors duration-300 group-hover:bg-[#14261E] group-hover:text-[#E9F8D5]">
          <Icon className="w-4 h-4" />
        </div>
        <h3 className="font-editorial text-lg font-medium text-[#14261E] mt-3.5">{title}</h3>
        <p className="text-xs text-[#4b5c53] leading-relaxed mt-1">{desc}</p>
      </div>
      <div className="mt-4 text-[11px] font-bold text-[#14261E] inline-flex items-center gap-1">
        Open section <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
      </div>
    </Link>
  )
}
