import { useI18n } from '../../i18n/useI18n'
import { clockLabel } from '../../lib/time'
import styles from './Admin.module.css'

type Props = {
  startMinutes: number | null
  endMinutes: number | null
  breakStart: number | null
  breakEnd: number | null
  label: string
  compact?: boolean
}

const day = 24 * 60
const ticks = [0, 6, 12, 18, 24]

function percent(minutes: number) {
  return `${(Math.max(0, Math.min(day, minutes)) / day) * 100}%`
}

export function HoursRuler({ startMinutes, endMinutes, breakStart, breakEnd, label, compact }: Props) {
  const { t } = useI18n()
  const hasHours = startMinutes !== null && endMinutes !== null && endMinutes > startMinutes
  const hasBreak = hasHours && breakStart !== null && breakEnd !== null && breakEnd > breakStart
  const description = hasHours
    ? hasBreak
      ? t.doctors.rulerWithBreak(clockLabel(startMinutes), clockLabel(endMinutes), clockLabel(breakStart), clockLabel(breakEnd))
      : t.doctors.ruler(clockLabel(startMinutes), clockLabel(endMinutes))
    : t.doctors.noHours
  return (
    <div className={styles.ruler} data-compact={compact || undefined} role="img" aria-label={`${label}: ${description}`}>
      <div className={styles.rulerTrack}>
        {hasHours && (
          <span className={styles.rulerHours} style={{ left: percent(startMinutes), width: `calc(${percent(endMinutes)} - ${percent(startMinutes)})` }} />
        )}
        {hasBreak && (
          <span className={styles.rulerBreak} style={{ left: percent(breakStart), width: `calc(${percent(breakEnd)} - ${percent(breakStart)})` }} />
        )}
      </div>
      {!compact && (
        <div className={styles.rulerTicks} aria-hidden="true">
          {ticks.map((hour) => (
            <span key={hour} className={styles.rulerTick} style={{ left: percent(hour * 60) }}>
              {String(hour).padStart(2, '0')}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function HoursAxis() {
  return (
    <div className={styles.axis} aria-hidden="true">
      {ticks.map((hour) => (
        <span key={hour} className={styles.rulerTick} style={{ left: percent(hour * 60) }}>
          {String(hour).padStart(2, '0')}
        </span>
      ))}
    </div>
  )
}
