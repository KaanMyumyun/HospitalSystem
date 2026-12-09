import type { ReactNode, Ref } from 'react'
import {
  Button as AriaButton,
  Link as AriaLink,
  type ButtonProps as AriaButtonProps,
  type LinkProps as AriaLinkProps,
} from 'react-aria-components'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './Button.module.css'

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'destructiveSolid'
export type ButtonSize = 'sm' | 'md' | 'lg'

type Look = {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: IconName
  iconAfter?: IconName
  stretch?: boolean
  className?: string
  children?: ReactNode
}

function Content({ icon, iconAfter, children, pending }: Pick<Look, 'icon' | 'iconAfter' | 'children'> & { pending?: boolean }) {
  return (
    <>
      {icon && <Pictogram name={icon} />}
      {children !== undefined && children !== null && <span className={styles.label}>{children}</span>}
      {iconAfter && <Pictogram name={iconAfter} />}
      {pending && <span className={styles.progress} aria-hidden="true" />}
    </>
  )
}

export type ButtonProps = Look & Omit<AriaButtonProps, 'className' | 'children' | 'style'> & { ref?: Ref<HTMLButtonElement> }

export function Button({ variant = 'secondary', size = 'md', icon, iconAfter, stretch, className, children, ...props }: ButtonProps) {
  return (
    <AriaButton
      {...props}
      className={cx(styles.button, stretch && styles.stretch, className)}
      data-variant={variant}
      data-size={size}
    >
      {({ isPending }) => <Content icon={icon} iconAfter={iconAfter} pending={isPending}>{children}</Content>}
    </AriaButton>
  )
}

export type LinkButtonProps = Look & Omit<AriaLinkProps, 'className' | 'children' | 'style'>

export function LinkButton({ variant = 'secondary', size = 'md', icon, iconAfter, stretch, className, children, ...props }: LinkButtonProps) {
  return (
    <AriaLink
      {...props}
      className={cx(styles.button, stretch && styles.stretch, className)}
      data-variant={variant}
      data-size={size}
    >
      <Content icon={icon} iconAfter={iconAfter}>{children}</Content>
    </AriaLink>
  )
}

type IconButtonProps = Omit<AriaButtonProps, 'className' | 'children' | 'style' | 'aria-label'> & {
  ref?: Ref<HTMLButtonElement>
  icon: IconName
  label: string
  variant?: 'tertiary' | 'secondary' | 'onBand'
  size?: ButtonSize
  className?: string
}

export function IconButton({ icon, label, variant = 'tertiary', size = 'md', className, ...props }: IconButtonProps) {
  return (
    <AriaButton {...props} aria-label={label} className={cx(styles.button, styles.iconOnly, className)} data-variant={variant} data-size={size}>
      <Pictogram name={icon} />
    </AriaButton>
  )
}

export function TextLink({ className, ...props }: Omit<AriaLinkProps, 'className'> & { className?: string }) {
  return <AriaLink {...props} className={cx(styles.textLink, className)} />
}
