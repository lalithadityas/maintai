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
  ShieldCheck,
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

  const submitCopilotQuestion = async (rawQuestion) => {
    const trimmed = (rawQuestion ?? copilotInput).trim()
    if (!trimmed || copilotLoading) return

    setCopilotError(null)
    setCopilotResponse(null)
    setLastCopilotQuestion(trimmed)
    setCopilotInput('')
    setCopilotFocused(false)
    setCopilotLoading(true)

    try {
      const res = await api.postCopilot(trimmed)
      setCopilotResponse({
        intent: res.intent,
        answer: res.answer || 'No response text returned.',
      })
    } catch (err) {
      setCopilotError(formatApiError(err))
    } finally {
      setCopilotLoading(false)
    }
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
    <div className="min-h-screen bg-[#06110b] text-white selection:bg-[#9af835]/35 selection:text-[#06110b]">
      {/* Ultra-thin Fixed Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-50 h-[2px] bg-transparent"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left scale-x-0 bg-gradient-to-r from-[#65A30D] via-[#9af835] to-[#b8ff6b] transition-transform duration-75"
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

          {/* Center: Floating Translucent White Pill Navbar (true center-aligned on desktop) */}
          <nav
            aria-label="Primary"
            className="hidden md:flex lg:absolute lg:left-1/2 lg:-translate-x-1/2 items-center gap-1 rounded-full bg-white/80 backdrop-blur-md border border-black/[0.06] shadow-[0_8px_28px_rgba(17,18,16,0.06)] px-1.5 py-1.5"
          >
            {NAV_LINKS.map((item) => {
              const active = activeSection === item.id
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveSection(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] whitespace-nowrap transition-all ${active
                    ? 'bg-[#f4f6f1] text-[#111210] font-semibold shadow-[inset_0_0_0_1px_rgba(17,18,16,0.05)]'
                    : 'text-[#4c534c] font-medium hover:text-[#111210] hover:bg-[#f4f6f1]/70'
                    }`}
                >
                  {item.label}
                </a>
              )
            })}
            <Link
              to="/simulator"
              className="px-3.5 py-1.5 rounded-full text-[13px] font-medium text-[#4c534c] hover:text-[#111210] hover:bg-[#f4f6f1]/70 whitespace-nowrap transition-all"
            >
              Simulator
            </Link>
          </nav>

          {/* Right: Lime Open Dashboard + Dark AI Copilot Pills */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-[#9af835] hover:bg-[#aefb55] text-[#0b0c0a] text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition-colors shadow-[0_4px_14px_rgba(154,248,53,0.28)]"
            >
              Open Dashboard
            </Link>
            <Link
              to="/copilot"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-[#111816] hover:bg-[#1b2421] text-white border border-[#84CC16]/80 text-[12px] sm:text-[13px] font-semibold whitespace-nowrap transition-colors shadow-[0_4px_14px_rgba(17,24,22,0.18)]"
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
              className="sm:hidden mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-white bg-[#111816] border border-[#84CC16]/80"
            >
              <Sparkles className="w-4 h-4 text-[#9af835]" />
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

        {/* Subtle Atmospheric Scrims dissolving seamlessly into deep pine-emerald (#06110b) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(247,248,242,0.82) 0%, rgba(247,248,242,0.42) 28%, rgba(247,248,242,0.0) 52%, rgba(6,17,11,0.35) 76%, #06110b 100%)',
          }}
        />

        {/* Main Hero Content Layer */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 sm:px-10 lg:px-12 pt-[128px] sm:pt-[148px] lg:pt-[162px] pb-8 flex-1 flex flex-col justify-between gap-8">
          {/* Centered Editorial Headline → Subtitle → Dual CTAs in the open sky */}
          <div className="max-w-3xl lg:max-w-4xl mx-auto text-center">
            <h1
              className="hero-enter font-editorial-display text-3xl sm:text-5xl lg:text-[3.5rem] xl:text-[3.9rem] font-normal leading-[1.03] tracking-[-0.03em] text-[#14261E] [text-wrap:balance]"
              style={{ '--hero-delay': '140ms' }}
            >
              Anticipate spare-part shortages{' '}
              <em className="italic font-normal text-[#65A30D]">before</em>{' '}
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
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-[#9af835] hover:bg-[#aefb55] text-[#06110b] text-xs sm:text-[13px] font-bold transition-all duration-200 hover:-translate-y-0.5 shadow-[0_10px_28px_rgba(10,20,15,0.22),inset_0_1px_0_rgba(255,255,255,0.55)]"
              >
                Launch Operations Dashboard
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to="/simulator"
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-[#0d1c14]/70 hover:bg-[#0d1c14]/85 backdrop-blur-xl backdrop-saturate-150 border border-white/25 text-white text-xs sm:text-[13px] font-semibold transition-all duration-200 hover:-translate-y-0.5 shadow-[0_10px_28px_rgba(10,20,15,0.22),inset_0_1px_0_rgba(255,255,255,0.3)]"
              >
                <Sliders className="w-4 h-4 text-[#9af835]" />
                Run +7d Disruption Simulator
              </Link>
            </div>
          </div>

          {/* Floating Bottom Live Stats Strip (no background card) */}
          <div
            className="hero-enter w-full pt-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
            style={{ '--hero-delay': '480ms' }}
          >
            <div className="inline-flex items-center gap-2.5 text-[#eef4ec] lg:max-w-[340px] shrink-0">
              <img
                src="/maintai-logo.png"
                alt="MaintAI"
                className="w-6 h-6 object-contain shrink-0"
              />
              <span className="text-xs sm:text-[13px] font-medium leading-snug text-[#d7e5da]">
                Live RandomForest, IsolationForest &amp; decision-engine reasoning
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-4 lg:gap-x-9 flex-1 lg:max-w-[740px] lg:justify-items-start">
              <EditorialStat
                loading={backendOnline === null}
                value={kpis.total_spare_parts ?? '—'}
                label="Tracked Spare SKUs"
                sub={
                  kpis.critical_shortages != null
                    ? `${kpis.critical_shortages} critical shortages`
                    : 'Loading live...'
                }
              />
              <EditorialStat
                loading={backendOnline === null}
                value={rf.mae ?? '—'}
                label="RF Demand MAE"
                sub={rf.baseline_mae ? `vs ${rf.baseline_mae} 7d MA` : 'Chronological test'}
              />
              <EditorialStat
                loading={backendOnline === null}
                value={iso.recall != null ? `${(iso.recall * 100).toFixed(0)}%` : '—'}
                label="Anomaly Recall"
                sub="IsolationForest probe"
              />
              <EditorialStat
                loading={backendOnline === null}
                value={kpis.pending_maintenance_jobs ?? '—'}
                label="Active Work Orders"
                sub={
                  kpis.blocked_by_parts != null
                    ? `${kpis.blocked_by_parts} parts-blocked`
                    : 'Live queue'
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section: Dedicated Interactive AI Copilot Section */}
      <section
        id="copilot-preview"
        className="relative py-16 sm:py-20 scroll-mt-16"
        style={{
          background:
            'radial-gradient(ellipse at 50% 52%, rgba(154, 248, 53, 0.09), transparent 54%), #06110b',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal className="max-w-xl mx-auto text-center mb-9 sm:mb-11">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9af835] font-semibold">
              Local AI Copilot
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#f4f7f2] mt-2 leading-tight">
              Ask anything about your machines, inventory, or delays.
            </h2>
          </Reveal>

          <Reveal variant="scale" delay={120} className="flex justify-center">
            <div
              id="hero-copilot"
              ref={copilotCardRef}
              className="relative overflow-hidden w-full max-w-[600px] rounded-[28px] bg-gradient-to-br from-[#193023]/65 via-[#0e1c15]/78 to-[#11241a]/75 backdrop-blur-2xl backdrop-saturate-150 border border-[#d6f5dc]/22 shadow-[0_28px_70px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(255,255,255,0.08)] p-6 sm:p-8 text-white"
            >
              {/* Glossy Specular Sheen Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit]"
                style={{
                  background:
                    'linear-gradient(150deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 28%, transparent 54%), radial-gradient(ellipse at 25% 0%, rgba(185,255,140,0.12) 0%, transparent 48%)',
                }}
              />

              <div className="relative">
                {/* Centered Green M Icon */}
                <div className="mx-auto w-9 h-9 mb-2.5">
                  <img
                    src="/maintai-logo.png"
                    alt="MaintAI"
                    className="w-full h-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
                  />
                </div>

                {/* Greeting + Title */}
                <div className="text-center mb-4">
                  <p className="text-xs font-medium text-white/70">{getTimeGreeting()}</p>
                  <h3 className="font-editorial text-[26px] leading-tight text-white mt-0.5">
                    How can I help you?
                  </h3>
                </div>

                {/* Live Loading / Response / Error Panel */}
                {copilotLoading && (
                  <div className="mb-3 rounded-xl border border-white/15 bg-white/[0.08] backdrop-blur-md px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#e6eee8]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9af835] shrink-0" />
                    <span>Analyzing live telemetry &amp; forecasts…</span>
                  </div>
                )}

                {copilotResponse && (
                  <div className="mb-3 rounded-xl border border-white/15 bg-white/[0.08] backdrop-blur-md p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#9af835] line-clamp-1">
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
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9af835] hover:underline"
                      >
                        Open in Copilot
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                )}

                {copilotError && (
                  <div className="mb-3 rounded-xl border border-red-300/35 bg-red-500/15 backdrop-blur-md px-3.5 py-2.5 text-[11px] text-red-100 space-y-1">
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
                        className="text-[#9af835] hover:underline font-semibold inline-flex items-center gap-0.5"
                      >
                        Full Copilot <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                )}

                {/* Quick-Prompt Chips */}
                {!copilotResponse && !copilotLoading && (
                  <div className="mb-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {COPILOT_SHORTCUTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => submitCopilotQuestion(prompt)}
                        className="rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.09] hover:border-[#9af835]/50 px-3 py-2 text-[11px] leading-snug text-[#dce4de] transition-colors text-left"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {/* Live Input Field + Lime Circular Arrow Button */}
                <form
                  onSubmit={handleCopilotFormSubmit}
                  className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/[0.08] focus-within:border-[#9af835]/70 focus-within:bg-white/[0.12] pl-4 pr-2 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-colors"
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
                    className="w-8 h-8 rounded-full bg-[#9af835] hover:bg-[#aefb55] disabled:opacity-80 disabled:hover:bg-[#9af835] text-[#0b0c0a] grid place-items-center shrink-0 transition-all shadow-[0_2px_10px_rgba(154,248,53,0.4),inset_0_1px_0_rgba(255,255,255,0.5)]"
                  >
                    {copilotLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                  </button>
                </form>

                {/* Footer Live Reasoning Caption */}
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10px] leading-relaxed text-white/55">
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

      {/* Section: Interconnected Decision Loop (Deep Forest Emerald + Sunlit Lime Glow) */}
      <section
        id="workflow"
        className="relative py-16 sm:py-20 scroll-mt-16"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(101, 163, 13, 0.14), transparent 60%), linear-gradient(180deg, #06110b 0%, #09160f 100%)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal className="max-w-2xl mb-10">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9af835] font-semibold">
              Connected Intelligence
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#f4f7f2] mt-2">
              One continuous chain from sensor telemetry to procurement action.
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
      </section>

      {/* Section: Dual Machine Learning Architecture (Deep Emerald Rounded Glass Panel) */}
      <section id="architecture" className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 pb-16 sm:pb-20 scroll-mt-20">
        <Reveal
          variant="scale"
          className="rounded-[28px] border border-[#9af835]/15 bg-[#0c1a12] p-6 sm:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9af835] font-semibold">
                Verified Machine Learning
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#f4f7f2] mt-2">
                Honest, reproducible{' '}
                <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#9af835] text-[#0a140f] font-medium">
                  ML Models
                </span>{' '}
                evaluated against baselines.
              </h2>
            </div>
            <Link
              to="/anomaly-detection"
              className="text-xs font-semibold text-[#9af835] hover:underline inline-flex items-center gap-1"
            >
              Inspect live model metrics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Reveal delay={80}>
              <div className="h-full rounded-2xl border border-white/10 bg-[#102218] hover:border-[#9af835]/45 transition-all duration-300 hover:-translate-y-0.5 p-6 sm:p-7 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono-tech text-xs px-3 py-1 rounded-full bg-[#9af835] text-[#06110b] font-bold">
                    Model 01 • RandomForestRegressor
                  </span>
                  <span className="text-xs font-semibold text-[#9af835]">
                    {rf.mae_improvement_pct ? `+${rf.mae_improvement_pct}% vs Baseline` : 'Trained'}
                  </span>
                </div>
                <h3 className="font-editorial text-2xl font-normal text-[#f4f7f2]">
                  Spare-Parts Demand Forecasting
                </h3>
                <p className="text-sm text-[#b2c2b7] leading-relaxed">
                  Trained with a strict chronological 80/20 split ({rf.split_date || 'time-ordered'})
                  on 38,325 daily consumption rows using lag-1, lag-7, lag-14, rolling averages,
                  day-of-week, and production activity features—producing recursive 7, 14, and 30-day
                  forecasts.
                </p>
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#b5d9be]/14">
                  <div>
                    <div className="text-[11px] text-[#8da193]">Test MAE</div>
                    <div className="font-mono-tech text-base font-semibold text-[#f4f7f2]">
                      {rf.mae ?? '1.0921'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8da193]">7d MA Baseline</div>
                    <div className="font-mono-tech text-base font-semibold text-[#c2d1c6]">
                      {rf.baseline_mae ?? '1.1765'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8da193]">Test RMSE</div>
                    <div className="font-mono-tech text-base font-semibold text-[#f4f7f2]">
                      {rf.rmse ?? '1.4332'}
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={180}>
              <div className="h-full rounded-2xl border border-white/10 bg-[#102218] hover:border-[#9af835]/45 transition-all duration-300 hover:-translate-y-0.5 p-6 sm:p-7 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono-tech text-xs px-3 py-1 rounded-full bg-[#9af835] text-[#06110b] font-bold">
                    Model 02 • IsolationForest
                  </span>
                  <span className="text-xs font-semibold text-[#9af835]">
                    {iso.recall != null ? `${(iso.recall * 100).toFixed(0)}% Recall` : 'Trained'}
                  </span>
                </div>
                <h3 className="font-editorial text-2xl font-normal text-[#f4f7f2]">
                  Equipment Operating Anomaly Detection
                </h3>
                <p className="text-sm text-[#b2c2b7] leading-relaxed">
                  Fitted on healthy operating baselines across temperature, vibration, pressure,
                  operating hours, and failure history, with min-max decision-score normalization to{' '}
                  <span className="font-mono-tech text-[#f4f7f2]">[0, 100]</span>. Explicitly scoped to detect unusual
                  operating conditions—never claiming exact remaining useful life.
                </p>
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#b5d9be]/14">
                  <div>
                    <div className="text-[11px] text-[#8da193]">Normal Train Obs</div>
                    <div className="font-mono-tech text-base font-semibold text-[#f4f7f2]">
                      {iso.training_normal_observations ?? '732'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8da193]">Injected Recall</div>
                    <div className="font-mono-tech text-base font-semibold text-[#f4f7f2]">
                      {iso.recall != null ? `${(iso.recall * 100).toFixed(0)}%` : '100%'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8da193]">Normal FPR</div>
                    <div className="font-mono-tech text-base font-semibold text-[#c2d1c6]">
                      {iso.normal_false_positive_rate != null
                        ? `${(iso.normal_false_positive_rate * 100).toFixed(1)}%`
                        : '4.1%'}
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </Reveal>
      </section>

      {/* Lower Warm Hero-Sky Off-White Curved Surface (Workspace Sections + Lime Footer) */}
      <div className="bg-[#F4F7F2] text-[#14261E] border-t border-white/10 rounded-t-[40px] sm:rounded-t-[52px] pt-16 pb-8">
        {/* Section: Platform Modules */}
        <section id="modules" className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12 pb-14 scroll-mt-20">
          <Reveal className="max-w-2xl mb-10">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#4d7c0f] font-semibold">
              Workspace Sections
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#14261E] mt-2">
              Every operational{' '}
              <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#9af835] text-[#0a140f] font-medium">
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

        {/* Sunlit Lime-Emerald Rounded Footer */}
        <footer className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
          <Reveal variant="scale">
            <div className="rounded-[28px] bg-gradient-to-r from-[#9af835] via-[#a7f94a] to-[#8ee82e] text-[#0b1b12] px-6 sm:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_14px_34px_rgba(101,163,13,0.18),inset_0_1px_0_rgba(255,255,255,0.55)]">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#0b1b12]" />
                <span className="text-xs font-medium">
                  <strong className="font-editorial text-base font-semibold tracking-[-0.01em]">MaintAI</strong>{' '}
                  — AI Spare Parts Demand &amp; Maintenance Prioritization Planner
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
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
    <div className="h-full rounded-2xl border border-[#9af835]/15 bg-[#0c1a12]/90 backdrop-blur-sm p-5 flex flex-col justify-between hover:border-[#9af835]/55 hover:-translate-y-1 transition-all duration-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      <div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono-tech text-[#9af835] font-semibold">STEP {step}</span>
          <span className="font-mono-tech px-2.5 py-0.5 rounded-full bg-[#b5d9be]/10 text-[#e9f2ec] border border-[#b5d9be]/12">
            {metric}
          </span>
        </div>
        <h3 className="font-editorial text-xl font-normal text-[#f4f7f2] mt-3">{title}</h3>
        <p className="text-xs text-[#a8bbb0] leading-relaxed mt-2">{body}</p>
      </div>
      <Link
        to={to}
        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#9af835] hover:underline"
      >
        {cta} <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  )
}

function ModuleTile({ icon: Icon, title, desc, to }) {
  return (
    <Link
      to={to}
      className="h-full group rounded-2xl border border-[#d9e1d2] bg-white/80 hover:bg-white hover:border-[#65A30D]/60 text-[#14261E] p-5 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between shadow-[0_4px_16px_rgba(20,38,30,0.04)] hover:shadow-[0_12px_28px_rgba(20,38,30,0.08)]"
    >
      <div>
        <div className="w-10 h-10 rounded-xl bg-[#9af835] grid place-items-center text-[#0a140f] transition-colors duration-300 group-hover:bg-[#14261E] group-hover:text-[#9af835]">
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
