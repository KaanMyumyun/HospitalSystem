import type { UseQueryResult } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import type { AppointmentDto, DoctorDto } from '../../api/client'
import type { Reference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { todayKey } from '../../lib/calendar'
import { minutesOfDay } from '../../lib/dates'
import { personName } from '../../lib/names'
import { clockLabel, scheduleWindow } from '../../lib/time'
import { visitStatus } from '../../lib/visit'
import type { Slot } from '../../types'
import { Pictogram } from '../../ui/Pictogram'
import { StatusTag } from '../../ui/Signage'
import { EmptyState, ErrorState } from '../../ui/States'
import { daySlots, hoursOn, slotKeyOf, withoutBookings } from './model'
import { slotLabel } from './slotLabel'
import type { PendingSlot } from './Timetable'
import styles from './DayBoard.module.css'

type Props = {
  reference: Reference
  doctors: DoctorDto[]
  queries: UseQueryResult<AppointmentDto[]>[]
  dateKey: string
  now: number
  selectedAppointmentId?: number
  selectedSlotKey?: string
  selectedDoctorId?: number
  pending: PendingSlot | null
  isMoving: boolean
  movingId?: number
  onSlot: (slot: Slot, element: HTMLElement, doctorId: number) => void
}

const shown = new Set(['available', 'booked', 'cancelled'])

export function DayBoard({ reference, doctors, queries, dateKey, now, selectedAppointmentId, selectedSlotKey, selectedDoctorId, pending, isMoving, movingId, onSlot }: Props) {
  const { t, fmt } = useI18n()

  const columns = doctors.map((doctor, index) => {
    const schedule = reference.schedule(doctor.doctorId)
    const query = queries[index]
    const built = daySlots(schedule, doctor.doctorId, query?.data ?? null, dateKey, now)
    const slots = doctor.isActive ? built : withoutBookings(built)
    return { doctor, schedule, query, slots, hours: hoursOn(schedule, dateKey) }
  })

  const scheduled = columns.filter((column) => column.schedule)
  if (doctors.length === 0) {
    return (
      <EmptyState icon="stethoscope" title={t.reception.boardEmptyTitle}>
        {t.reception.boardEmptyText}
      </EmptyState>
    )
  }

  const windows = scheduled.map((column) => (column.schedule ? scheduleWindow(column.schedule) : { startMinutes: 9 * 60, endMinutes: 17 * 60 }))
  const start = Math.min(...windows.map((span) => span.startMinutes), 8 * 60)
  const end = Math.max(...windows.map((span) => span.endMinutes), 17 * 60)
  const shortest = Math.min(...scheduled.map((column) => column.schedule?.slotDurationMin ?? 30), 60)
  const perMinute = Math.min(4, Math.max(1.3, 46 / shortest))
  const height = (end - start) * perMinute
  const hours = Array.from({ length: Math.floor((end - start) / 60) + 1 }, (_, index) => Math.ceil(start / 60) * 60 + index * 60).filter((minutes) => minutes <= end)
  const isToday = todayKey(now) === dateKey
  const nowTop = isToday ? (minutesOfDay(now) - start) * perMinute : -1

  return (
    <div className={styles.board} data-board="" style={{ '--columns': columns.length, '--height': `${height}px` } as CSSProperties}>
      <div className={styles.head}>
        <div className={styles.corner} aria-hidden="true" />
        {columns.map(({ doctor, hours: today }) => (
          <div key={doctor.doctorId} className={styles.columnHead} data-selected={doctor.doctorId === selectedDoctorId || undefined}>
            <span className={styles.doctorName}>{personName(doctor.name)}</span>
            <span className={styles.doctorHours}>
              {!doctor.isActive
                ? t.reception.notBookable
                : today.kind === 'working'
                ? `${today.from}–${today.to}`
                : today.kind === 'away'
                  ? t.reception.awayUntil(fmt.dateOnly(today.until))
                  : today.kind === 'off'
                    ? t.summary.notWorking
                    : t.reception.noHours}
            </span>
          </div>
        ))}
      </div>
      <div className={styles.body}>
        <div className={styles.gutter} aria-hidden="true">
          {hours.map((minutes) => (
            <span key={minutes} className={styles.hour} style={{ top: `${(minutes - start) * perMinute}px` }}>
              {clockLabel(minutes)}
            </span>
          ))}
          {nowTop >= 0 && nowTop <= height && <span className={styles.nowDot} style={{ top: `${nowTop}px` }} />}
        </div>
        {columns.map(({ doctor, schedule, query, slots }) => (
          <section key={doctor.doctorId} className={styles.column} aria-label={personName(doctor.name)}>
            {hours.map((minutes) => (
              <span key={minutes} className={styles.hourLine} style={{ top: `${(minutes - start) * perMinute}px` }} aria-hidden="true" />
            ))}
            {nowTop >= 0 && nowTop <= height && <span className={styles.nowLine} style={{ top: `${nowTop}px` }} aria-hidden="true" />}
            {!schedule ? (
              <p className={styles.columnNote}>{t.reception.noHours}</p>
            ) : query?.error && !query.data ? (
              <div className={styles.columnNote}>
                <ErrorState compact message={describeError(query.error)} onRetry={() => void query.refetch()} />
              </div>
            ) : (
              <ul className={styles.slots}>
                {slots.map((slot) => {
                  const [hoursPart = 0, minutesPart = 0] = slot.time.split(':').map(Number)
                  const minutes = hoursPart * 60 + minutesPart
                  const key = slotKeyOf(slot.day, slot.time)
                  const isPending = pending?.doctorId === doctor.doctorId && pending.slotKey === key && slot.status === 'available'
                  const appointment = slot.status === 'booked' || slot.status === 'cancelled' ? slot.appointment : undefined
                  const visit = appointment ? visitStatus(appointment, now) : undefined
                  const ghost = slot.status === 'available' && !isMoving && !isPending ? slot.ghost : undefined
                  const ghostId = `ghost-${doctor.doctorId}-${key}`
                  const interactive = shown.has(slot.status)
                  if (!interactive && slot.status !== 'break' && slot.status !== 'away' && slot.status !== 'loading') return null
                  const selected =
                    (appointment && appointment.appointmentId === selectedAppointmentId) ||
                    (slot.status === 'available' && selectedSlotKey === key && selectedDoctorId === doctor.doctorId)
                  const style = { top: `${(minutes - start) * perMinute}px`, height: `${(schedule.slotDurationMin || 30) * perMinute}px` }
                  if (!interactive) {
                    return (
                      <li key={key} className={styles.slot} data-status={slot.status} style={style} aria-hidden="true">
                        {slot.status === 'break' && minutes === schedule.breakStartMinute ? t.slots.breakLabel : null}
                      </li>
                    )
                  }
                  return (
                    <li key={key} className={styles.slotItem} style={style}>
                      <button
                        type="button"
                        className={styles.slot}
                        data-status={isPending ? 'pending' : slot.status}
                        data-visit={visit}
                        data-selected={selected || undefined}
                        data-moving-self={(movingId !== undefined && appointment?.appointmentId === movingId) || undefined}
                        data-moving={isMoving || undefined}
                        aria-label={slotLabel(slot, t, fmt, now, isMoving)}
                        aria-describedby={ghost ? ghostId : undefined}
                        aria-pressed={selected || undefined}
                        onClick={(event) => onSlot(slot, event.currentTarget, doctor.doctorId)}
                      >
                        <span className={styles.slotBody}>
                          <span className={styles.slotTime}>{slot.time}</span>{' '}
                          {isPending ? (
                            <span className={styles.slotName}>{pending.patientName}</span>
                          ) : appointment ? (
                            <span className={styles.slotName}>{appointment.patientName}</span>
                          ) : (
                            <>
                              {ghost && (
                                <>
                                  <span className={styles.ghost} data-name={ghost.patientName} aria-hidden="true" />
                                  <span className="visually-hidden" id={ghostId}>
                                    {t.slots.ghost} {ghost.patientName}
                                  </span>
                                </>
                              )}
                              <span className={styles.slotAdd}>
                                <Pictogram name={isMoving ? 'move' : 'plus'} size={16} />
                              </span>
                            </>
                          )}
                          {visit && visit !== 'booked' && (
                            <>
                              {' '}
                              <span className={styles.slotTag}>
                                <StatusTag status={visit} size="sm" />
                              </span>
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
