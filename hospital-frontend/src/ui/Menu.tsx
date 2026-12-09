import type { ReactNode } from 'react'
import {
  Header,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  Popover,
  Separator,
  type MenuItemProps,
  type MenuProps,
  type MenuSectionProps,
} from 'react-aria-components'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './Menu.module.css'
import overlay from './Overlay.module.css'

export function MenuPopover({ children, placement = 'bottom end' }: { children: ReactNode; placement?: 'bottom end' | 'bottom start' | 'top end' }) {
  return (
    <Popover className={cx(overlay.popover, styles.popover)} placement={placement} offset={6}>
      {children}
    </Popover>
  )
}

export function Menu<T extends object>({ className, ...props }: Omit<MenuProps<T>, 'className'> & { className?: string }) {
  return <AriaMenu {...props} className={cx(styles.menu, className)} />
}

type ItemProps = Omit<MenuItemProps, 'className' | 'children'> & {
  icon?: IconName
  children: ReactNode
  detail?: ReactNode
  tone?: 'danger'
  className?: string
}

export function MenuItem({ icon, children, detail, tone, className, ...props }: ItemProps) {
  return (
    <AriaMenuItem {...props} className={cx(styles.item, className)} data-tone={tone}>
      {({ isSelected, selectionMode }) => (
        <>
          {selectionMode !== 'none' ? (
            <span className={styles.mark} data-selected={isSelected || undefined} data-mode={selectionMode} aria-hidden="true" />
          ) : icon ? (
            <Pictogram name={icon} />
          ) : (
            <span aria-hidden="true" />
          )}
          <span className={styles.itemLabel}>{children}</span>
          {detail && <span className={styles.detail}>{detail}</span>}
        </>
      )}
    </AriaMenuItem>
  )
}

export function MenuSection<T extends object>({ title, children, ...props }: { title?: string; children: ReactNode } & Omit<MenuSectionProps<T>, 'children' | 'className'>) {
  return (
    <AriaMenuSection {...props} className={styles.section}>
      {title && <Header className={styles.header}>{title}</Header>}
      {children}
    </AriaMenuSection>
  )
}

export function MenuSeparator() {
  return <Separator className={styles.separator} />
}
