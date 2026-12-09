import type { AppointmentDto, DoctorDto } from '../../api/client'
import type { Reference } from '../../data/reference'
import { useI18n } from '../../i18n/useI18n'
import { dayOf } from '../../lib/calendar'
import { personName } from '../../lib/names'
import { Button } from '../../ui/Button'
import { StatusTag, ZoneTile } from '../../ui/Signage'
import { Skeleton } from '../../ui/States'
import { daySlots, hoursOn, slotKeyOf, weekStats, withoutBookings, type TodayHours } from './model'
import { SlotKey, SummaryMeter } from './SummaryParts'
import styles from './Reception.module.css'

type Props = {
  reference: Reference
  departmentId?: number
  doctors: DoctorDto[]
  appointments: (AppointmentDto[] | undefined)[]
  loading: boolean
  dateKey: string
  now: number
  onBook: (slotKey: string, doctorId: number) => void
}

export function DaySummary({ reference, departmentId, doctors, appointments, loading, dateKey, now, onBook }: Props) {
  const { t, fmt } = useI18n()
  const department = reference.department(departmentId)
  if (!department) return null
  const zone = reference.zone(department.id)
  const columns = doctors.map((doctor, index) => {
    const schedule = reference.schedule(doctor.doctorId)
    const built = daySlots(schedule, doctor.doctorId, appointments[index] ?? null, dateKey, now)
    const slots = doctor.isActive ? built : withoutBookings(built)
    return { doctor, slots, hours: hoursOn(schedule, dateKey), stats: weekStats([slots], now) }
  })
  const totals = weekStats(
    columns.map((column) => column.slots),
    now,
  )
  const next = columns
    .flatMap((column) => column.slots.filter((slot) => slot.status === 'available').map((slot) => ({ slot, doctor: column.doctor })))
    .sort((a, b) => a.slot.time.localeCompare(b.slot.time))[0]

  const describe = (doctor: DoctorDto, hours: TodayHours) => {
    if (!doctor.isActive) return t.reception.notBookable
    if (hours.kind === 'working') return `${hours.from}–${hours.to}`
    if (hours.kind === 'away') return t.reception.awayUntil(fmt.dateOnly(hours.until))
    if (hours.kind === 'off') return t.summary.notWorking
    return t.reception.noHours
  }

  return (
    <div className={styles.summary}>
      <div className={styles.summaryDoctor}>
        <ZoneTile code={zone.code} hue={zone.hue} size="lg" />
        <div>
          <p className={styles.summaryName}>{department.name}</p>
          <p className={styles.muted}>{fmt.longDate(dayOf(dateKey))}</p>
        </div>
      </div>

      {columns.length > 0 && (
        <ul className={styles.dayDoctors}>
          {columns.map(({ doctor, hours, stats }) => (
            <li key={doctor.doctorId}>
              <span className={styles.dayDoctorName}>{personName(doctor.name)}</span>
              <span className={styles.muted}>{describe(doctor, hours)}</span>
              {!loading && hours.kind === 'working' && (
                <span className={styles.dayDoctorCounts}>
                  {t.summary.booked(stats.booked)} · {t.summary.open(stats.open)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {loading ? (
        <Skeleton lines={3} label={t.common.loading} />
      ) : (
        <>
          <SummaryMeter booked={totals.booked} open={totals.open} />

          {totals.unmarked > 0 && (
            <p className={styles.attention}>
              <StatusTag status="notMarked" size="sm" />
              {t.summary.unmarked(totals.unmarked)}
            </p>
          )}

          <div className={styles.nextOpening}>
            <span className={styles.signLabel}>{t.summary.nextOpening}</span>
            {next ? (
              <Button variant="secondary" iconAfter="arrowRight" onPress={() => onBook(slotKeyOf(next.slot.day, next.slot.time), next.doctor.doctorId)}>
                {next.slot.time} · {personName(next.doctor.name)}
              </Button>
            ) : (
              <span className={styles.muted}>{t.summary.noOpeningDay}</span>
            )}
          </div>
        </>
      )}

      <SlotKey />
    </div>
  )
}
