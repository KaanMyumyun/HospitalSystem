import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cx } from './cx'
import { requestHeadingFocus, takeHeadingFocus } from './focusRequest'
import styles from './Page.module.css'

type Props = {
  title: string
  eyebrow?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  before?: ReactNode
  size?: 'normal' | 'compact'
  className?: string
}

export function PageHeading({ title, eyebrow, subtitle, actions, before, size = 'normal', className }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeHeadingFocus()) heading.current?.focus({ preventScroll: true })
  }, [])
  useLayoutEffect(() => {
    const element = heading.current
    return () => {
      if (element && element === document.activeElement) requestHeadingFocus()
    }
  }, [])
  return (
    <header className={cx(styles.heading, className)} data-size={size}>
      {before}
      <div className={styles.titleRow}>
        <div className={styles.titles}>
          {eyebrow && <div className={styles.eyebrow}>{eyebrow}</div>}
          <h1 id="page-title" tabIndex={-1} ref={heading} className={styles.title}>
            {title}
          </h1>
          {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
        </div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}

export function Page({
  children,
  width = 'wide',
  className,
  fillScreen,
}: {
  children: ReactNode
  width?: 'wide' | 'full' | 'narrow'
  className?: string
  fillScreen?: boolean
}) {
  return (
    <div className={cx(styles.page, className)} data-width={width} data-fill-screen={fillScreen || undefined}>
      {children}
    </div>
  )
}
