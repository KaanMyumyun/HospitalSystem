import type { ReactElement, ReactNode } from 'react'
import { OverlayArrow, Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components'
import styles from './Overlay.module.css'

type Props = { content: ReactNode; children: ReactElement; delay?: number; placement?: 'top' | 'bottom' | 'start' | 'end' }

export function Tooltip({ content, children, delay = 500, placement = 'top' }: Props) {
  return (
    <TooltipTrigger delay={delay} closeDelay={100}>
      {children}
      <AriaTooltip className={styles.tooltip} placement={placement} offset={8}>
        <OverlayArrow className={styles.arrow}>
          <svg width={12} height={6} viewBox="0 0 12 6" aria-hidden="true">
            <path d="M0 0 6 6 12 0" />
          </svg>
        </OverlayArrow>
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  )
}
