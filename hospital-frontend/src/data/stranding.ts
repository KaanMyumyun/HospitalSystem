import { useSyncExternalStore } from 'react'
import { AffectedBookingsError, type CancelAffected } from '../api/client'

export type StrandingRequest = {
  id: number
  title: string
  keepLabel: string
  error: AffectedBookingsError
  confirm: (reason: string) => Promise<void>
  keep: () => void
}

const listeners = new Set<() => void>()
let current: StrandingRequest | null = null
let nextId = 1

function publish(request: StrandingRequest | null) {
  current = request
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot() {
  return current
}

export function useStrandingRequest() {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

export async function withStrandingCheck<T>(
  action: (cancel?: CancelAffected) => Promise<T>,
  wording: { title: string; keepLabel: string },
): Promise<T | null> {
  try {
    return await action()
  } catch (error) {
    if (!(error instanceof AffectedBookingsError)) throw error
    current?.keep()
    return new Promise<T | null>((resolve, reject) => {
      const id = nextId++
      const close = () => {
        if (current?.id === id) publish(null)
      }
      const request: StrandingRequest = {
        id,
        title: wording.title,
        keepLabel: wording.keepLabel,
        error,
        keep: () => {
          close()
          resolve(null)
        },
        confirm: async (reason) => {
          try {
            const result = await action({ cancelAffectedAppointments: true, cancellationReason: reason })
            close()
            resolve(result)
          } catch (next) {
            if (next instanceof AffectedBookingsError) {
              if (current?.id === id) publish({ ...request, error: next })
              return
            }
            close()
            reject(next)
          }
        },
      }
      publish(request)
    })
  }
}
