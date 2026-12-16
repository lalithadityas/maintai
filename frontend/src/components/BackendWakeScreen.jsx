import { useEffect, useState } from 'react'
import { api } from '../services/api'

export default function BackendWakeScreen() {
  const [waking, setWaking] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let retryTimer

    const checkBackend = async () => {
      try {
        await api.getHealth()
        if (active) setWaking(false)
        return
      } catch {
        if (active) {
          setWaking(true)
          setAttempt((current) => current + 1)
        }
      }

      if (active) {
        retryTimer = setTimeout(checkBackend, 3000)
      }
    }

    checkBackend()

    return () => {
      active = false
      clearTimeout(retryTimer)
    }
  }, [])

  if (!waking) return null

  return (
    <div
      className="absolute inset-0 z-30 grid place-items-center bg-[#f7f8f5]/70 px-6 backdrop-blur-[2px]"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-4 border-[#dfe3d7] border-t-[#748a1d]" />
        <h2 className="text-lg font-semibold text-[#222321]">Starting the backend</h2>
        <p className="mt-2 text-sm leading-6 text-[#62665d]">
          Backend is starting. This usually takes 30–60 seconds...
        </p>
        {attempt > 0 && (
          <p className="mt-3 text-xs text-[#8a8e84]">
            Still waiting for the server to wake up...
          </p>
        )}
      </div>
    </div>
  )
}
