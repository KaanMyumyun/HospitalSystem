import { useSyncExternalStore } from 'react'

export type ShellDialog = 'shortcuts' | 'password' | null

const listeners = new Set<() => void>()
let open: ShellDialog = null

export function openShellDialog(dialog: ShellDialog) {
  open = dialog
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot() {
  return open
}

export function useShellDialog() {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
