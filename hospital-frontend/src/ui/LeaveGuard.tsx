import { useBlocker, type ShouldBlockFn } from '@tanstack/react-router'
import { useCallback, useRef, type ReactNode } from 'react'
import { useI18n } from '../i18n/useI18n'
import { ConfirmDialog } from './ConfirmDialog'

export type LeavePlace = { pathname: string; search: Record<string, unknown> }
export type LeaveAction = 'PUSH' | 'REPLACE' | 'FORWARD' | 'BACK' | 'GO'

type Props = {
  when: boolean
  stays?: (current: LeavePlace, next: LeavePlace, action: LeaveAction) => boolean
  historyOnly?: boolean
  title?: string
  actionLabel?: string
  safeLabel?: string
  children?: ReactNode
}

export function LeaveGuard({ when, stays, historyOnly = false, title, actionLabel, safeLabel, children }: Props) {
  const { t } = useI18n()
  const resume = useRef<HTMLElement | null>(null)
  const shouldBlockFn = useCallback<ShouldBlockFn>(
    ({ current, next, action }) => {
      if (!when) return false
      if (historyOnly && (action === 'PUSH' || action === 'REPLACE')) return false
      const place = (location: typeof current): LeavePlace => ({ pathname: location.pathname, search: location.search as Record<string, unknown> })
      if (stays?.(place(current), place(next), action)) return false
      resume.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      return true
    },
    [when, stays, historyOnly],
  )
  const blocker = useBlocker({ shouldBlockFn, enableBeforeUnload: when, disabled: !when, withResolver: true })

  const keep = () => {
    const target = resume.current
    resume.current = null
    blocker.reset?.()
    if (!target) return
    const started = performance.now()
    const settle = () => {
      const active = document.activeElement
      if (!active || active === document.body) {
        if (target.isConnected) target.focus({ preventScroll: true })
        return
      }
      if (active.closest('[role="alertdialog"]') && performance.now() - started < 1000) requestAnimationFrame(settle)
    }
    requestAnimationFrame(settle)
  }

  return (
    <ConfirmDialog
      isOpen={blocker.status === 'blocked'}
      onOpenChange={(open) => {
        if (!open) keep()
      }}
      title={title ?? t.common.discardTitle}
      safeLabel={safeLabel ?? t.common.keepEditing}
      actionLabel={actionLabel ?? t.common.discard}
      tone="danger"
      onAction={() => blocker.proceed?.()}
    >
      {children ?? <p>{t.common.discardText}</p>}
    </ConfirmDialog>
  )
}
