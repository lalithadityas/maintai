import React, { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Activity,
  FileText,
  Globe,
  Mic,
  Package,
  Paperclip,
  Plus,
  RotateCcw,
  Sparkles,
  Truck,
  X,
} from 'lucide-react'
import ErrorBanner from '../components/ErrorBanner'
import StatusBadge from '../components/StatusBadge'
import { api, formatApiError } from '../services/api'

const STARTER_CARDS = [
  {
    icon: Activity,
    title: 'Explain critical machine risk',
    subtitle: 'Telemetry, anomaly score & blocking spares',
    prompt: 'Explain why machine M-104 is critical.',
  },
  {
    icon: Package,
    title: 'Today’s spare-part reorders',
    subtitle: 'ML demand forecast & purchase priorities',
    prompt: 'What should we reorder today?',
  },
  {
    icon: ClipboardList,
    title: 'Prioritize maintenance queue',
    subtitle: 'Ranked work orders & parts availability',
    prompt: 'Which work orders should be prioritized?',
  },
  {
    icon: Truck,
    title: 'Simulate +7d supplier delay',
    subtitle: 'Live shortage & order volume impact',
    prompt: 'What happens if supplier lead time increases by seven days?',
  },
]

const QUICK_CHIPS = [
  'Which machines have the highest risk?',
  'Which parts are specifically low?',
  'ml metrics',
  'Summarize the current manufacturing risk.',
  'm104',
  'sp1 30d',
  'blocked',
  'overstock',
  'suppliers',
]

const ATTACHMENT_ACCEPT = '.txt,.md,.csv,.pdf,.png,.jpg,.jpeg,.webp'
const MAX_ATTACHMENT_COUNT = 5
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024
const MAX_TOTAL_ATTACHMENT_SIZE = 10 * 1024 * 1024

export default function AiCopilot() {
  const location = useLocation()
  const navigate = useNavigate()
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState(null)
  const [attachments, setAttachments] = useState([])
  const [unsupportedMessage, setUnsupportedMessage] = useState('')
  const [attachmentNotice, setAttachmentNotice] = useState('')

  const chatViewportRef = useRef(null)
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)
  const streamTimerRef = useRef(null)
  const initialQuestionHandledRef = useRef(false)

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) clearInterval(streamTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const viewport = chatViewportRef.current
    viewport?.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`
    }
  }, [input])

  const sendQuestion = async (questionText) => {
    const filesToSend = [...attachments]
    const q = (questionText ?? input).trim() || (filesToSend.length ? 'Analyze the attached files.' : '')
    if ((!q && !filesToSend.length) || loading) return

    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current)
      streamTimerRef.current = null
    }

    setError(null)
    setAttachmentNotice('')
    setUnsupportedMessage('')
    setShowSuggestions(false)
    setMessages((prev) => [
      ...prev,
      { role: 'user', answer: q, attachments: filesToSend.map((file) => file.name) },
    ])
    if (!questionText) setInput('')
    setLoading(true)

    const startedAt = performance.now()
    try {
      const res = await api.postCopilot(q, filesToSend)
      setAttachments((prev) => prev.filter((file) => !filesToSend.includes(file)))
      const elapsed = performance.now() - startedAt
      const thinkDelay = Math.max(0, 620 - elapsed)
      if (thinkDelay > 0) {
        await new Promise((resolve) => setTimeout(resolve, thinkDelay))
      }

      const fullText = res.answer || ''
      const tokens = fullText.split(/(\s+)/)
      setLoading(false)

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          intent: res.intent,
          answer: fullText,
          displayedAnswer: '',
          isStreaming: true,
          highlights: res.highlights || [],
          recommended_actions: res.recommended_actions || [],
        },
      ])

      let cursor = 0
      streamTimerRef.current = setInterval(() => {
        cursor = Math.min(tokens.length, cursor + 3)
        const partial = tokens.slice(0, cursor).join('')
        const done = cursor >= tokens.length

        setMessages((prev) => {
          const next = [...prev]
          const lastIdx = next.length - 1
          if (lastIdx >= 0 && next[lastIdx].role === 'assistant') {
            next[lastIdx] = {
              ...next[lastIdx],
              displayedAnswer: partial,
              isStreaming: !done,
            }
          }
          return next
        })

        if (done) {
          clearInterval(streamTimerRef.current)
          streamTimerRef.current = null
        }
      }, 22)
    } catch (err) {
      setError(formatApiError(err))
      setLoading(false)
    }
  }

  useEffect(() => {
    textareaRef.current?.focus()

    const initialQuestion = location.state?.initialQuestion
    if (
      !initialQuestionHandledRef.current &&
      typeof initialQuestion === 'string' &&
      initialQuestion.trim()
    ) {
      initialQuestionHandledRef.current = true
      navigate(location.pathname, { replace: true, state: null })
      sendQuestion(initialQuestion)
    }
  }, [location.key])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendQuestion()
    }
  }

  const handleAttachmentSelect = (e) => {
    const selectedFiles = Array.from(e.target.files || [])
    e.target.value = ''
    if (!selectedFiles.length) return

    const supportedExtensions = /\.(txt|md|csv|pdf|png|jpe?g|webp)$/i
    const invalidFiles = selectedFiles.filter(
      (file) => file.size > MAX_ATTACHMENT_SIZE || !supportedExtensions.test(file.name),
    )
    const validFiles = selectedFiles.filter(
      (file) => file.size <= MAX_ATTACHMENT_SIZE && supportedExtensions.test(file.name),
    )
    const existing = new Set(attachments.map((file) => `${file.name}:${file.size}:${file.lastModified}`))
    const uniqueFiles = validFiles.filter((file) => {
      const key = `${file.name}:${file.size}:${file.lastModified}`
      if (existing.has(key)) return false
      existing.add(key)
      return true
    })
    let totalSize = attachments.reduce((sum, file) => sum + file.size, 0)
    const filesToAdd = []
    for (const file of uniqueFiles) {
      if (
        attachments.length + filesToAdd.length >= MAX_ATTACHMENT_COUNT ||
        totalSize + file.size > MAX_TOTAL_ATTACHMENT_SIZE
      ) {
        continue
      }
      filesToAdd.push(file)
      totalSize += file.size
    }

    setAttachments((prev) => [...prev, ...filesToAdd])
    if (invalidFiles.length || filesToAdd.length < uniqueFiles.length) {
      setAttachmentNotice(
        `Supported: TXT, MD, CSV, PDF, PNG, JPG, WEBP; up to ${MAX_ATTACHMENT_COUNT} files, 5 MB each, and 10 MB total. Invalid or excess selections were skipped.`,
      )
    } else {
      setAttachmentNotice('')
    }
  }

  const removeAttachment = (fileToRemove) => {
    setAttachments((prev) => prev.filter((file) => file !== fileToRemove))
    setAttachmentNotice('')
  }

  const handleCopy = (idx, text) => {
    navigator.clipboard?.writeText(text)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 1500)
  }

  const resetChat = () => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current)
      streamTimerRef.current = null
    }
    setMessages([])
    setLoading(false)
    setError(null)
    setShowSuggestions(false)
    setAttachments([])
    setUnsupportedMessage('')
    setAttachmentNotice('')
  }

  const renderComposer = () => (
    <div className="pt-2 pb-1 shrink-0 max-w-3xl mx-auto w-full">
      {messages.length > 0 && showSuggestions && (
        <div className="mb-2.5 p-2.5 rounded-2xl border border-[#e6e8e1] bg-white shadow-md flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendQuestion(chip)}
              className="px-2.5 py-1 rounded-full bg-[#f7f8f5] hover:bg-[#f0f6d2] border border-[#e3e5de] text-[11px] font-medium text-[#292b26] cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendQuestion()
        }}
        className="copilot-composer rounded-[22px] border border-[#343730] bg-[#11130f] shadow-[0_8px_28px_rgba(12,14,10,0.16)] focus-within:border-[#748a1d] transition-colors p-2.5 pl-4"
      >
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pb-2">
            {attachments.map((file) => (
              <span
                key={`${file.name}:${file.size}:${file.lastModified}`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-[#d8dbd2]"
              >
                <FileText className="h-3 w-3 shrink-0 text-[#d4f24b]" />
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(file)}
                  aria-label={`Remove ${file.name}`}
                  className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[#aeb2a7] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        {attachmentNotice && (
          <p role="alert" className="pb-2 text-[11px] text-[#ffb4a2]">
            {attachmentNotice}
          </p>
        )}
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="How can I help you today?"
          className="copilot-input w-full resize-none bg-transparent outline-none text-sm text-white placeholder:text-[#858a80] py-1 max-h-[150px] border-0"
          style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff', caretColor: '#d4f24b' }}
        />
        {unsupportedMessage && (
          <p role="status" className="pt-1 text-[11px] text-[#d4f24b]">
            {unsupportedMessage}
          </p>
        )}
        <div className="flex items-center justify-between pt-2 mt-1.5">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ATTACHMENT_ACCEPT}
              onChange={handleAttachmentSelect}
              className="hidden"
              aria-label="Choose files to attach"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading || attachments.length >= MAX_ATTACHMENT_COUNT}
              aria-label="Add files"
              title="Add files (TXT, MD, CSV, PDF, PNG, JPG, WEBP; up to 5 MB each)"
              className="grid h-8 w-8 place-items-center rounded-full border border-[#343730] bg-[#1b1e18] text-[#d4f24b] hover:border-[#667d2a] hover:bg-[#29351a] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="h-4 w-4" />
            </button>
            {[
              { Icon: Paperclip, label: 'More attachment options' },
              { Icon: Globe, label: 'Web search' },
              { Icon: Mic, label: 'Voice input' },
            ].map(({ Icon, label }) => (
              <button
                key={label}
                type="button"
                onClick={() => setUnsupportedMessage(`${label} is not supported currently.`)}
                aria-label={label}
                title={label}
                className="grid h-8 w-8 place-items-center rounded-full text-[#aeb2a7] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSuggestions((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                  showSuggestions
                    ? 'bg-[#29351a] border-[#667d2a] text-[#d4f24b]'
                    : 'bg-[#1b1e18] border-[#343730] text-[#b8bbb2] hover:border-[#667d2a] hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                Prompts
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || (!input.trim() && attachments.length === 0)}
            aria-label="Send message"
            className={`w-9 h-9 rounded-full text-[#171915] grid place-items-center cursor-pointer disabled:bg-[#35382f] disabled:text-[#8d9087] disabled:opacity-100 transition-colors ${
              input.trim() || attachments.length > 0
                ? 'bg-white hover:bg-[#f1f1f1]'
                : 'bg-[#d4f24b] hover:bg-[#e1ff66]'
            }`}
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </form>
      <div className="flex items-center justify-center gap-1.5 pt-3 text-[11px] text-[#858a80]">
        <img
          src="/maintai-full-logo.png"
          alt="MaintAI"
          className="h-4 w-[58px] object-contain"
        />
        <span>Live RandomForest, IsolationForest &amp; decision-engine reasoning</span>
      </div>
    </div>
  )

  return (
    <div className="flex h-full min-h-0 max-w-4xl flex-col mx-auto">
      {error && (
        <div className="pt-3 shrink-0">
          <ErrorBanner error={error} />
        </div>
      )}
      {/* Scrollable Chat Viewport */}
      <div
        ref={chatViewportRef}
        className="copilot-scroll-area min-h-0 flex-1 overflow-y-auto py-3 px-1 sm:py-4 sm:px-3"
      >
        {messages.length === 0 ? (
          /* Claude / ChatGPT Centered Welcome Empty State */
          <div className="min-h-full flex flex-col justify-center max-w-2xl mx-auto py-2">
            <div className="text-center space-y-3 mb-7">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#e6e8e1] shadow-sm p-2 mx-auto grid place-items-center">
                <img
                  src="/maintai-logo.png"
                  alt="MaintAI"
                  className="w-full h-full object-contain"
                />
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-[#222321]">
                How can I help with maintainence operations today?
              </h2>
              <p className="text-xs text-[#666962] max-w-md mx-auto">
                Ask full questions or quick shorthand queries like{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#eff1ea] text-[#222321] font-mono-tech">m104</code>,{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#eff1ea] text-[#222321] font-mono-tech">sp1 30d</code>, or{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#eff1ea] text-[#222321] font-mono-tech">+7d</code>.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-1.5 mt-4 mb-4 sm:mb-5">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendQuestion(chip)}
                  className="px-2.5 py-1 rounded-full border border-[#e3e5de] bg-white hover:bg-[#f0f6d2] hover:border-[#c3d66b] text-[11px] font-medium text-[#555950] hover:text-[#222321] transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            {renderComposer()}

            <div className="mt-4">
              <div className="mb-2.5 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#858a80]">
                Quick Start
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_CARDS.map(({ icon: Icon, ...card }) => (
                  <button
                    key={card.prompt}
                    type="button"
                    onClick={() => sendQuestion(card.prompt)}
                    className="group flex min-h-[78px] items-start gap-3 rounded-2xl border border-[#e8e8e1] bg-white/90 p-3 text-left shadow-[0_2px_8px_rgba(30,32,24,0.03)] transition-all hover:-translate-y-0.5 hover:border-[#cbd6a7] hover:bg-white hover:shadow-[0_8px_20px_rgba(30,32,24,0.07)] cursor-pointer"
                  >
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e8f4ce] text-[#607c17]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-[#222321] group-hover:text-[#4b610a]">
                        {card.title}
                      </span>
                      <span className="mt-1 block text-[11px] leading-relaxed text-[#777c72]">
                        {card.subtitle}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Chat Messages */
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={resetChat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#e3e5de] bg-white hover:bg-[#f4f5f0] text-xs font-medium text-[#222321] cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Chat
              </button>
            </div>
            {messages.map((m, idx) =>
              m.role === 'user' ? (
                <div key={idx} className="flex justify-end">
                  <div className="max-w-[82%] space-y-2 rounded-2xl rounded-tr-sm bg-[#222321] text-[#ffffff] px-4 py-2.5 text-[13.5px] leading-relaxed shadow-sm">
                    <div>{m.answer}</div>
                    {m.attachments?.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {m.attachments.map((fileName) => (
                          <span
                            key={fileName}
                            className="inline-flex max-w-full items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px]"
                          >
                            <FileText className="h-3 w-3 shrink-0" />
                            <span className="truncate">{fileName}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div key={idx} className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-xl bg-white border border-[#e6e8e1] p-1.5 shrink-0 mt-0.5 shadow-xs">
                    <img
                      src="/maintai-logo.png"
                      alt="MaintAI"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#222321]">MaintAI Copilot</span>
                        {m.intent && (
                          <span className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#eff1ea] text-[#60770e] font-semibold">
                            {m.intent.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(idx, m.answer)}
                        title="Copy response"
                        className="inline-flex items-center gap-1 text-[11px] text-[#777c72] hover:text-[#222321] cursor-pointer"
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="text-[13.5px] leading-[1.68] text-[#292b26] whitespace-pre-line">
                      {m.displayedAnswer ?? m.answer}
                      {m.isStreaming && (
                        <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#748a1d] animate-pulse" />
                      )}
                    </div>

                    {!m.isStreaming && m.highlights?.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {m.highlights.map((h, i) => (
                          <div
                            key={i}
                            className="rounded-xl bg-white border border-[#e6e8e1] p-3 shadow-[0_1px_4px_rgba(30,32,24,0.03)]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tech text-xs font-bold text-[#222321]">
                                {h.id}
                              </span>
                              <StatusBadge label={h.status} />
                            </div>
                            <div className="text-[11px] text-[#666962] truncate mt-1">{h.label}</div>
                            <div className="text-xs text-[#60770e] font-semibold mt-0.5">{h.metric}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {!m.isStreaming && m.recommended_actions?.length > 0 && (
                      <div className="rounded-xl bg-[#f0f6d2]/60 border border-[#dce8ae] p-3.5 space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#4b610a]">
                          Recommended Next Steps
                        </div>
                        {m.recommended_actions.map((act, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs text-[#292b26]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#187347] shrink-0 mt-0.5" />
                            <span>{act}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-[#e6e8e1] p-1.5 shrink-0">
                  <img
                    src="/maintai-logo.png"
                    alt="MaintAI"
                    className="w-full h-full object-contain animate-pulse"
                  />
                </div>
                <div className="pt-1.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#60770e] font-medium">
                    <span>Thinking — analyzing live ML forecasts, sensor scores & inventory</span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#748a1d] animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#748a1d] animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#748a1d] animate-bounce" />
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {messages.length > 0 && renderComposer()}
    </div>
  )
}
