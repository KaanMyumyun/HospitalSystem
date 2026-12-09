import { useId, type ReactNode } from 'react'
import { useI18n } from '../i18n/useI18n'
import type { VisitStatus } from '../lib/visit'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './Signage.module.css'

export function ZoneTile({ code, hue, size = 'md', title, className }: { code: string; hue: number; size?: 'sm' | 'md' | 'lg'; title?: string; className?: string }) {
  return (
    <span className={cx(styles.zone, className)} data-hue={hue} data-size={size} title={title} aria-hidden={title ? undefined : true}>
      {code}
    </span>
  )
}

const statusIcons: Record<VisitStatus, IconName | null> = {
  booked: null,
  notMarked: 'alert',
  seen: 'check',
  noShow: 'ban',
  cancelled: 'close',
}

export function StatusTag({ status, size = 'md' }: { status: VisitStatus; size?: 'sm' | 'md' }) {
  const { t } = useI18n()
  const icon = statusIcons[status]
  return (
    <span className={styles.status} data-status={status} data-size={size}>
      {icon && <Pictogram name={icon} size={16} />}
      <span className={icon ? styles.statusWord : undefined}>{t.status[status]}</span>
    </span>
  )
}

export function HMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg className={cx(styles.hmark, className)} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="3" />
      <path d="M10 8v16M22 8v16M10 16h12" />
    </svg>
  )
}

export function HazardRibbon({ children }: { children: ReactNode }) {
  return (
    <div className={styles.hazard} role="note">
      <span className={styles.hazardTape} aria-hidden="true" />
      <span className={styles.hazardText}>{children}</span>
      <span className={styles.hazardTape} aria-hidden="true" />
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className={styles.kbd}>{children}</kbd>
}

export function SignLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx(styles.signLabel, className)}>{children}</span>
}

export function Panel({
  children,
  title,
  titleLevel = 2,
  actions,
  tone = 'tint',
  className,
  label,
  id,
}: {
  children: ReactNode
  title?: ReactNode
  titleLevel?: 2 | 3
  actions?: ReactNode
  tone?: 'tint' | 'rule' | 'plain'
  className?: string
  label?: string
  id?: string
}) {
  const Heading = titleLevel === 2 ? 'h2' : 'h3'
  const titleId = useId()
  return (
    <section className={cx(styles.panel, className)} data-tone={tone} aria-label={label} aria-labelledby={!label && title ? titleId : undefined} id={id}>
      {(title || actions) && (
        <header className={styles.panelHeader}>
          {title && (
            <Heading className={styles.panelTitle} id={titleId}>
              {title}
            </Heading>
          )}
          {actions && <div className={styles.panelActions}>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
