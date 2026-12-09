import type { ReactNode } from 'react'
import { useI18n } from '../i18n/useI18n'
import { Button } from './Button'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './States.module.css'
import { useDelay } from './useDelay'

export function EmptyState({ icon = 'info', title, children, action, compact }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={styles.empty} data-compact={compact || undefined}>
      <span className={styles.emptyIcon} aria-hidden="true">
        <Pictogram name={icon} size={compact ? 20 : 24} />
      </span>
      <div className={styles.emptyText}>
        <p className={styles.emptyTitle}>{title}</p>
        {children && <div className={styles.emptyBody}>{children}</div>}
      </div>
      {action && <div className={styles.emptyAction}>{action}</div>}
    </div>
  )
}

export function ErrorState({ title, message, onRetry, compact }: { title?: string; message: string; onRetry?: () => void; compact?: boolean }) {
  const { t } = useI18n()
  return (
    <div className={styles.error} role="alert" data-compact={compact || undefined}>
      <Pictogram name="alert" />
      <div className={styles.emptyText}>
        <p className={styles.emptyTitle}>{title ?? t.common.loadFailed}</p>
        <p className={styles.emptyBody}>{message}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" icon="refresh" onPress={onRetry}>
          {t.common.retry}
        </Button>
      )}
    </div>
  )
}

export function Delayed({ ms = 200, children }: { ms?: number; children: ReactNode }) {
  return useDelay(ms) ? children : null
}

export function Skeleton({ lines = 3, className, label }: { lines?: number; className?: string; label?: string }) {
  const { t } = useI18n()
  const slow = useDelay(3000)
  const shown = useDelay(200)
  const labelled = useDelay(400)
  return (
    <div className={cx(styles.skeleton, className)} role="status" aria-live="polite" data-shown={shown || undefined}>
      {shown && Array.from({ length: lines }, (_, index) => <span key={index} className={styles.bar} />)}
      <span className={labelled ? styles.loadingText : 'visually-hidden'}>{slow ? t.common.stillWorking : (label ?? t.common.loading)}</span>
    </div>
  )
}

export function InlineProgress({ label }: { label: string }) {
  return (
    <span className={styles.inline} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </span>
  )
}
