import { Outlet } from '@tanstack/react-router'
import { useEffect, useRef, type ReactNode } from 'react'
import { renewSessionIfDue } from '../api/client'
import { isTypingTarget, singleKeyShortcuts } from '../app/preferences'
import { areaOfPath, homeOf, navItemsOf } from '../app/roles'
import { preloadArea } from '../app/router'
import { budget } from '../data/budget'
import { useSession } from '../data/session'
import { useI18n } from '../i18n/useI18n'
import { HazardRibbon } from '../ui/Signage'
import { toast } from '../ui/toastQueue'
import { AffectedBookingsDialog } from '../features/shared/AffectedBookingsDialog'
import { ShellDialogs } from './ShellDialogs'
import { SignBand } from './SignBand'
import styles from './Shell.module.css'

function useActivityRenewal() {
  useEffect(() => {
    let last = 0
    const onActivity = () => {
      const now = Date.now()
      if (now - last < 30_000) return
      last = now
      void renewSessionIfDue()
    }
    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
    }
  }, [])
}

function useSessionEndWarning(endsAt: number | null) {
  const { t, fmt } = useI18n()
  useEffect(() => {
    if (!endsAt) return
    const warnAt = endsAt - 10 * 60_000
    const wait = warnAt - Date.now()
    if (wait > 2 ** 31 - 1) return
    let key: string | undefined
    const timer = window.setTimeout(() => {
      key = toast.warning(t.shell.sessionEnding(fmt.time(endsAt)), { description: t.shell.sessionEndingHint, timeout: null })
    }, Math.max(0, wait))
    return () => {
      window.clearTimeout(timer)
      if (key) toast.close(key)
    }
  }, [endsAt, t, fmt])
}

function useRequestPauseNotice() {
  const { t } = useI18n()
  useEffect(() => {
    let key: string | undefined
    let timer: number | undefined
    const clear = () => {
      window.clearTimeout(timer)
      if (key) toast.close(key)
      key = undefined
    }
    const stop = budget.onPause((until) => {
      clear()
      const left = Math.max(1000, until - Date.now())
      key = toast.warning(t.errors.tooMany(Math.ceil(left / 1000)), { timeout: null })
      timer = window.setTimeout(clear, left)
    })
    return () => {
      stop()
      clear()
    }
  }, [t])
}

export function Shell({ children }: { children?: ReactNode }) {
  const session = useSession()
  const { t } = useI18n()
  const searchInput = useRef<HTMLInputElement>(null)
  useActivityRenewal()
  useSessionEndWarning(session?.endsAt ?? null)
  useRequestPauseNotice()

  const role = session?.role
  useEffect(() => {
    const area = areaOfPath(homeOf(role))
    if (!area) return
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1200))
    const handle = idle(() => preloadArea(area))
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
    }
  }, [role])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const command = (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k'
      const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && singleKeyShortcuts() && !isTypingTarget(event.target)
      if (command || slash) {
        if (!searchInput.current) return
        event.preventDefault()
        searchInput.current.focus()
        searchInput.current.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!session) return null

  return (
    <div className={styles.shell} data-single-screen={navItemsOf(session.role).length === 1 || undefined}>
      <button
        type="button"
        className={styles.skip}
        onClick={() => document.getElementById('main')?.focus()}
      >
        {t.shell.skipToContent}
      </button>
      <SignBand session={session} searchInput={searchInput} />
      {session.demo && <HazardRibbon>{t.shell.demoRibbon}</HazardRibbon>}
      <main id="main" tabIndex={-1} className={styles.main}>
        {children ?? <Outlet />}
      </main>
      <ShellDialogs />
      <AffectedBookingsDialog />
    </div>
  )
}
