import type { ReactNode } from 'react'
import { Tab as AriaTab, TabList as AriaTabList, TabPanel as AriaTabPanel, Tabs as AriaTabs, type Key, type TabsProps } from 'react-aria-components'
import { cx } from './cx'
import styles from './Tabs.module.css'

export function Tabs({ className, ...props }: Omit<TabsProps, 'className'> & { className?: string }) {
  return <AriaTabs {...props} className={cx(styles.tabs, className)} />
}

export function TabList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <AriaTabList aria-label={label} className={styles.list}>
      {children}
    </AriaTabList>
  )
}

export function Tab({ id, children }: { id: Key; children: ReactNode }) {
  return (
    <AriaTab id={id} className={styles.tab}>
      {children}
    </AriaTab>
  )
}

export function TabPanel({ id, children, className }: { id: Key; children: ReactNode; className?: string }) {
  return (
    <AriaTabPanel id={id} className={cx(styles.panel, className)}>
      {children}
    </AriaTabPanel>
  )
}
