import { TooManyRequestsError } from '../api/client'

type Task = {
  run: () => Promise<unknown>
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
  signal?: AbortSignal
}

export type BudgetOptions = {
  perWindow: number
  windowMs: number
  concurrent: number
  now?: () => number
}

function abortError(signal: AbortSignal) {
  return signal.reason instanceof Error ? signal.reason : new DOMException('Aborted', 'AbortError')
}

export function createBudget({ perWindow, windowMs, concurrent, now = Date.now }: BudgetOptions) {
  const starts: number[] = []
  const queue: Task[] = []
  let running = 0
  let pausedUntil = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  const pauseListeners = new Set<(until: number) => void>()

  const pump = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    const at = now()
    while (starts.length > 0 && (starts[0] ?? 0) <= at - windowMs) starts.shift()
    if (pausedUntil <= at) {
      while (queue.length > 0 && running < concurrent && starts.length < perWindow) {
        const task = queue.shift()!
        if (task.signal?.aborted) {
          task.reject(abortError(task.signal))
          continue
        }
        starts.push(at)
        running++
        task
          .run()
          .then(task.resolve, (error: unknown) => {
            if (error instanceof TooManyRequestsError) {
              const refusedAt = now()
              const until = Math.max(pausedUntil, refusedAt + (error.retryAfterSeconds ?? 5) * 1000)
              const fresh = pausedUntil <= refusedAt
              pausedUntil = until
              if (fresh) pauseListeners.forEach((listener) => listener(until))
            }
            task.reject(error)
          })
          .finally(() => {
            running--
            pump()
          })
      }
    }
    if (queue.length > 0 && running < concurrent) {
      const windowWait = starts.length >= perWindow ? (starts[0] ?? at) + windowMs - at : 0
      timer = setTimeout(pump, Math.max(pausedUntil - at, windowWait, 25))
    }
  }

  return {
    run<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
      if (signal?.aborted) return Promise.reject(abortError(signal))
      return new Promise<T>((resolve, reject) => {
        const task: Task = { run: work, resolve: resolve as (value: unknown) => void, reject, signal }
        queue.push(task)
        signal?.addEventListener(
          'abort',
          () => {
            const index = queue.indexOf(task)
            if (index >= 0) {
              queue.splice(index, 1)
              reject(abortError(signal))
            }
          },
          { once: true },
        )
        pump()
      })
    },
    pending() {
      return queue.length
    },
    onPause(listener: (until: number) => void) {
      pauseListeners.add(listener)
      return () => {
        pauseListeners.delete(listener)
      }
    },
  }
}

export const budget = createBudget({ perWindow: 45, windowMs: 60_000, concurrent: 4 })
