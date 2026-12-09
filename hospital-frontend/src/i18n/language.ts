export type Language = 'en' | 'bg'

export const languages: readonly Language[] = ['en', 'bg']

export const localeOf: Record<Language, string> = { en: 'en-GB', bg: 'bg-BG' }

const storageKey = 'hospital-frontend-language'

function stored(): Language | null {
  try {
    const value = localStorage.getItem(storageKey)
    return value === 'en' || value === 'bg' ? value : null
  } catch {
    return null
  }
}

export function detectLanguage(): Language {
  const choice = stored()
  if (choice) return choice
  const preferred = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])
  return preferred.some((tag) => tag?.toLowerCase().startsWith('bg')) ? 'bg' : 'en'
}

let current: Language = detectLanguage()
const listeners = new Set<() => void>()

export function getLanguage() {
  return current
}

export function applyLanguage() {
  if (typeof document !== 'undefined') document.documentElement.lang = current
}

export function setLanguage(next: Language) {
  if (next === current) return
  current = next
  try {
    localStorage.setItem(storageKey, next)
  } catch {
    current = next
  }
  applyLanguage()
  for (const listener of listeners) listener()
}

export function subscribeLanguage(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
