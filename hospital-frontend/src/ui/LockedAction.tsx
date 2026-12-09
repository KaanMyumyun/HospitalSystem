import { useId } from 'react'
import { Dialog, DialogTrigger, Heading, Popover, Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { Button, type ButtonSize, type ButtonVariant } from './Button'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './Overlay.module.css'

type Props = {
  children: string
  icon?: IconName
  variant?: ButtonVariant
  size?: ButtonSize
  stretch?: boolean
  reason?: string
  hint?: string
}

export function LockedAction({ children, icon, variant = 'secondary', size, stretch, reason, hint }: Props) {
  const { t } = useI18n()
  const descriptionId = useId()
  const explanation = reason ?? t.locked.demo
  const short = hint ?? t.locked.short
  return (
    <DialogTrigger>
      <TooltipTrigger delay={0} closeDelay={0}>
        <Button
          variant={variant === 'primary' || variant === 'destructiveSolid' ? 'secondary' : variant}
          size={size}
          icon={icon}
          iconAfter="lock"
          stretch={stretch}
          aria-describedby={descriptionId}
          data-locked=""
        >
          {children}
        </Button>
        <AriaTooltip className={styles.tooltip} placement="top" offset={8}>
          {short}
        </AriaTooltip>
      </TooltipTrigger>
      <span id={descriptionId} className="visually-hidden">
        {short}
      </span>
      <Popover className={styles.popover} placement="bottom start" offset={8}>
        <Dialog className={styles.lockDialog}>
          {({ close }) => (
            <>
              <Heading slot="title" className={styles.lockTitle}>
                <Pictogram name="lock" />
                {t.locked.title(children)}
              </Heading>
              <p className={styles.lockText}>{explanation}</p>
              <Button size="sm" variant="secondary" onPress={close}>
                {t.common.gotIt}
              </Button>
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
