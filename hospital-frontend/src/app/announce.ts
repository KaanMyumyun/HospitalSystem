import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
let message = { text: '', id: 0 }
let clearing: ReturnType<typeof setTimeout> | undefined

function publish(text: string) {
  message = { text, id: message.id + 1 }
  for (const listener of listeners) listener()
}

export function announce(text: string) {
  clearTimeout(clearing)
  publish(text)
  clearing = setTimeout(() => publish(''), 7000)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot() {
  return message
}

export function useAnnouncement() {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
