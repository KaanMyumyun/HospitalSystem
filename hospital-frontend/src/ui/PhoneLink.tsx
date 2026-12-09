import { formatPhone } from '../lib/phone'
import { cx } from './cx'
import styles from './Button.module.css'

export function PhoneLink({ number, className }: { number: string; className?: string }) {
  return (
    <a className={cx(styles.phoneLink, className)} href={`tel:${number.replace(/[^\d+]/g, '')}`}>
      {formatPhone(number)}
    </a>
  )
}
