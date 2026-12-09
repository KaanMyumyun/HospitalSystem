import { useSyncExternalStore } from 'react'

const storageKey = 'hospital-frontend-single-key-shortcuts'
const listeners = new Set<() => void>()

function read() {
  try {
    return localStorage.getItem(storageKey) !== 'off'
  } catch {
    return true
  }
}

let singleKeys = typeof window === 'undefined' ? true : read()

export function singleKeyShortcuts() {
  return singleKeys
}

export function setSingleKeyShortcuts(on: boolean) {
  singleKeys = on
  try {
    if (on) localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, 'off')
  } catch {
    singleKeys = on
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSingleKeyShortcuts() {
  return useSyncExternalStore(subscribe, singleKeyShortcuts, singleKeyShortcuts)
}

export function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag !== 'INPUT') return false
  const type = (target as HTMLInputElement).type
  return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color'].includes(type)
}
