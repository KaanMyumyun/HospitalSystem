import type { Reference } from '../../data/reference'
import { useI18n } from '../../i18n/useI18n'
import { addDays } from '../../lib/calendar'
import { formatBreak } from '../../lib/format'
import { personName } from '../../lib/names'
import { getNextAvailableSlot } from '../../lib/schedule'
import { clockLabel, scheduleWindow } from '../../lib/time'
import type { Slot } from '../../types'
import { Button } from '../../ui/Button'
import { StatusTag, ZoneTile } from '../../ui/Signage'
import { Skeleton } from '../../ui/States'
import { slotKeyOf, weekStats } from './model'
import { SlotKey, SummaryMeter } from './SummaryParts'
import styles from './Reception.module.css'

type Props = { reference: Reference; doctorId?: number; slots: Slot[][]; failed?: boolean; now: number; monday: string; onBook: (slotKey: string, doctorId: number) => void }

export function WeekSummary({ reference, doctorId, slots, failed, now, monday, onBook }: Props) {
  const { t, fmt } = useI18n()
  const doctor = reference.doctor(doctorId)
  const schedule = reference.schedule(doctorId)
  if (!doctor) return null
  const zone = reference.zone(doctor.departmentId)
  const loading = slots.some((row) => row.some((slot) => slot.status === 'loading'))
  const stats = weekStats(slots, now)
  const next = getNextAvailableSlot(slots)
  const lastDay = addDays(monday, 6)
  const timeOff = (schedule?.timeOff ?? []).filter((entry) => entry.lastDay >= monday && entry.firstDay <= lastDay)
  const hours = schedule ? scheduleWindow(schedule) : null

  return (
    <div className={styles.summary}>
      <div className={styles.summaryDoctor}>
        <ZoneTile code={zone.code} hue={zone.hue} size="lg" />
        <div>
          <p className={styles.summaryName}>{personName(doctor.name)}</p>
          <p className={styles.muted}>{reference.department(doctor.departmentId)?.name}</p>
        </div>
      </div>

      {schedule && hours && (
        <dl className={styles.summaryFacts}>
          <div>
            <dt>{t.summary.hours}</dt>
            <dd>
              {clockLabel(hours.startMinutes)}–{clockLabel(hours.endMinutes)} · {fmt.workingDays(schedule.workingDays)}
            </dd>
          </div>
          <div>
            <dt>{t.summary.slot}</dt>
            <dd>{t.summary.minutes(schedule.slotDurationMin)}</dd>
          </div>
          {schedule.breakStartMinute != null && schedule.breakEndMinute != null && (
            <div>
              <dt>{t.summary.break}</dt>
              <dd>{formatBreak(schedule)}</dd>
            </div>
          )}
        </dl>
      )}

      {failed || !schedule ? null : loading ? (
        <Skeleton lines={3} label={t.common.loading} />
      ) : (
        <>
          {doctor.isActive && <SummaryMeter booked={stats.booked} open={stats.open} />}

          {stats.unmarked > 0 && (
            <p className={styles.attention}>
              <StatusTag status="notMarked" size="sm" />
              {t.summary.unmarked(stats.unmarked)}
            </p>
          )}

          {doctor.isActive && (
            <div className={styles.nextOpening}>
              <span className={styles.signLabel}>{t.summary.nextOpening}</span>
              {next && doctorId !== undefined ? (
                <Button variant="secondary" iconAfter="arrowRight" onPress={() => onBook(slotKeyOf(next.day, next.time), doctorId)}>
                  {fmt.mediumDate(next.day)}, {next.time}
                </Button>
              ) : (
                <span className={styles.muted}>{t.summary.noOpening}</span>
              )}
            </div>
          )}
        </>
      )}

      {timeOff.length > 0 && (
        <div className={styles.timeOffNote}>
          <span className={styles.signLabel}>{t.summary.timeOff}</span>
          <ul>
            {timeOff.map((entry) => (
              <li key={entry.timeOffId}>
                {fmt.dateOnly(entry.firstDay)}
                {entry.lastDay !== entry.firstDay ? ` – ${fmt.dateOnly(entry.lastDay)}` : ''}
                {entry.reason ? ` · ${entry.reason}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      <SlotKey />
    </div>
  )
}
