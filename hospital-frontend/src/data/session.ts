import { useSyncExternalStore } from 'react'
import { clearSession, getStoredSession, isDemoRole, sessionExpiredEvent, type UserRole } from '../api/client'
import { personName } from '../lib/names'
import { tokenSignedInAt, tokenUserId, tokenUserName } from '../lib/session'

export const sessionLengthMs = 12 * 60 * 60_000

export type Session = {
  id: string
  role: UserRole
  userName: string
  displayName: string
  userId: number | null
  signedInAt: number | null
  endsAt: number | null
  demo: boolean
}

function read(): Session | null {
  const stored = getStoredSession()
  if (!stored) return null
  const userName = tokenUserName(stored.token) ?? ''
  const signedInAt = tokenSignedInAt(stored.token)
  return {
    id: stored.id,
    role: stored.role,
    userName,
    displayName: personName(userName),
    userId: tokenUserId(stored.token),
    signedInAt,
    endsAt: signedInAt === null ? null : signedInAt + sessionLengthMs,
    demo: isDemoRole(stored.role),
  }
}

let snapshot: Session | null | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function getSession() {
  if (snapshot === undefined) snapshot = read()
  return snapshot
}

export function refreshSession() {
  const previous = getSession()
  const next = read()
  if (next?.id === previous?.id && next?.role === previous?.role && next?.userName === previous?.userName) return
  snapshot = next
  emit()
}

export function endSession() {
  clearSession()
  refreshSession()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

if (typeof window !== 'undefined') window.addEventListener(sessionExpiredEvent, refreshSession)

export function useSession() {
  return useSyncExternalStore(subscribe, getSession, getSession)
}
