import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
let current = Date.now()
let timer: number | undefined

function schedule() {
  const wait = 60_000 - (Date.now() % 60_000) + 50
  timer = window.setTimeout(() => {
    current = Date.now()
    for (const listener of listeners) listener()
    schedule()
  }, wait)
}

function onVisible() {
  if (document.visibilityState !== 'visible') return
  current = Date.now()
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    current = Date.now()
    schedule()
    document.addEventListener('visibilitychange', onVisible)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }
}

function snapshot() {
  return current
}

export function currentTime() {
  return Date.now()
}

export function nowTick() {
  current = Date.now()
  for (const listener of listeners) listener()
}

export function useNow() {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
