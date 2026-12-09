import { icons, type IconName } from './icons'
import { cx } from './cx'
import styles from './Pictogram.module.css'

type Props = { name: IconName; size?: 16 | 20 | 24 | 32; className?: string; label?: string }

export function Pictogram({ name, size = 20, className, label }: Props) {
  return (
    <svg
      className={cx(styles.icon, className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {icons[name].map(([tag, attributes], index) => {
        if (tag === 'path') return <path key={index} d={attributes.d} />
        if (tag === 'circle') return <circle key={index} cx={attributes.cx} cy={attributes.cy} r={attributes.r} />
        return <rect key={index} x={attributes.x} y={attributes.y} width={attributes.width} height={attributes.height} />
      })}
    </svg>
  )
}
