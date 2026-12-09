import { useEffect, useState } from 'react'
import { probeApi } from '../../api/client'

export type ServerState = { phase: 'checking' | 'ready' | 'waking' | 'unreachable'; since: number }

const delays = [2000, 5000, 10_000, 20_000]

export function useServerStatus() {
  const [state, setState] = useState<ServerState>({ phase: 'checking', since: 0 })

  useEffect(() => {
    const controller = new AbortController()
    let attempt = 0
    let slowTimer: number | undefined
    let retryTimer: number | undefined
    const started = Date.now()

    const run = () => {
      window.clearTimeout(slowTimer)
      slowTimer = window.setTimeout(() => setState({ phase: 'waking', since: started }), 1500)
      probeApi(controller.signal)
        .then(() => {
          window.clearTimeout(slowTimer)
          setState({ phase: 'ready', since: started })
        })
        .catch(() => {
          window.clearTimeout(slowTimer)
          if (controller.signal.aborted) return
          const delay = delays[Math.min(attempt, delays.length - 1)] ?? 20_000
          attempt++
          setState({ phase: attempt > 3 ? 'unreachable' : 'waking', since: started })
          retryTimer = window.setTimeout(run, delay)
        })
    }
    run()
    return () => {
      controller.abort()
      window.clearTimeout(slowTimer)
      window.clearTimeout(retryTimer)
    }
  }, [])

  return state
}

export function useElapsedSeconds(since: number, active: boolean) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [since, active])
  return active ? seconds : 0
}
