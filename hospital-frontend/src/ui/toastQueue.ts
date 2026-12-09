import { UNSTABLE_ToastQueue as ToastQueue } from 'react-aria-components'

export type ToastTone = 'success' | 'info' | 'warning' | 'error'

export type ToastContent = {
  tone: ToastTone
  title: string
  description?: string
  action?: { label: string; onAction: () => void }
}

export const toastQueue = new ToastQueue<ToastContent>({ maxVisibleToasts: 4 })

const timeouts: Record<ToastTone, number | undefined> = { success: 6000, info: 8000, warning: undefined, error: undefined }

type Extra = { description?: string; action?: ToastContent['action']; timeout?: number | null; onClose?: () => void }

function show(tone: ToastTone, title: string, extra: Extra = {}) {
  const timeout = extra.timeout === null ? undefined : (extra.timeout ?? (extra.action ? 10_000 : timeouts[tone]))
  return toastQueue.add(
    { tone, title, description: extra.description, action: extra.action },
    { timeout, onClose: extra.onClose },
  )
}

export const toast = {
  success: (title: string, extra?: Extra) => show('success', title, extra),
  info: (title: string, extra?: Extra) => show('info', title, extra),
  warning: (title: string, extra?: Extra) => show('warning', title, extra),
  error: (title: string, extra?: Extra) => show('error', title, extra),
  close: (key: string) => toastQueue.close(key),
  clear: () => toastQueue.clear(),
}
