import { afterEach, describe, expect, it, vi } from 'vitest'
import { TooManyRequestsError } from '../api/client'
import { createBudget } from './budget'

afterEach(() => {
  vi.useRealTimers()
})

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('createBudget', () => {
  it('runs at most the allowed number of requests at once', async () => {
    const budget = createBudget({ perWindow: 100, windowMs: 60_000, concurrent: 2 })
    const gates = [deferred(), deferred(), deferred()]
    let started = 0
    const runs = gates.map((gate) =>
      budget.run(async () => {
        started++
        await gate.promise
      }),
    )
    await Promise.resolve()
    expect(started).toBe(2)
    gates[0]!.resolve()
    await runs[0]
    await new Promise((done) => setTimeout(done, 0))
    expect(started).toBe(3)
    gates[1]!.resolve()
    gates[2]!.resolve()
    await Promise.all(runs)
  })

  it('holds requests back once the window is used up, then lets them through', async () => {
    vi.useFakeTimers()
    let clock = 0
    const budget = createBudget({ perWindow: 2, windowMs: 1000, concurrent: 5, now: () => clock })
    const done: number[] = []
    const runs = [1, 2, 3].map((value) => budget.run(async () => done.push(value)))
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toEqual([1, 2])
    clock = 1000
    await vi.advanceTimersByTimeAsync(1000)
    await Promise.all(runs)
    expect(done).toEqual([1, 2, 3])
  })

  it('pauses everything after the server says too many requests', async () => {
    vi.useFakeTimers()
    let clock = 0
    const budget = createBudget({ perWindow: 50, windowMs: 60_000, concurrent: 4, now: () => clock })
    const refused = budget.run(async () => {
      throw new TooManyRequestsError('Too many requests', 3)
    })
    await expect(refused).rejects.toBeInstanceOf(TooManyRequestsError)
    let ran = false
    const next = budget.run(async () => {
      ran = true
    })
    await vi.advanceTimersByTimeAsync(1000)
    expect(ran).toBe(false)
    clock = 3000
    await vi.advanceTimersByTimeAsync(2000)
    await next
    expect(ran).toBe(true)
  })

  it('tells listeners once when a pause starts, with when it ends', async () => {
    let clock = 1000
    const budget = createBudget({ perWindow: 50, windowMs: 60_000, concurrent: 4, now: () => clock })
    const heard: number[] = []
    const stop = budget.onPause((until) => heard.push(until))
    const refuse = () =>
      budget.run(async () => {
        throw new TooManyRequestsError('Too many requests', 3)
      })
    await expect(refuse()).rejects.toBeInstanceOf(TooManyRequestsError)
    expect(heard).toEqual([4000])
    clock = 5000
    stop()
    await expect(refuse()).rejects.toBeInstanceOf(TooManyRequestsError)
    expect(heard).toEqual([4000])
  })

  it('drops a queued request whose caller gave up', async () => {
    const budget = createBudget({ perWindow: 50, windowMs: 60_000, concurrent: 1 })
    const gate = deferred()
    const first = budget.run(() => gate.promise)
    const controller = new AbortController()
    const second = budget.run(async () => 'ran', controller.signal)
    controller.abort()
    await expect(second).rejects.toThrow()
    expect(budget.pending()).toBe(0)
    gate.resolve()
    await first
  })
})
