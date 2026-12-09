import { useEffect, useRef } from 'react'
import type { AppointmentDto, DoctorDto } from '../../api/client'
import type { ReceptionSearch } from '../../app/search'
import type { Reference } from '../../data/reference'
import { useI18n } from '../../i18n/useI18n'
import type { Slot } from '../../types'
import { Button, IconButton } from '../../ui/Button'
import { EmptyState, Skeleton } from '../../ui/States'
import { AppointmentDetails } from './AppointmentDetails'
import { NewBooking } from './NewBooking'
import type { PendingSlot } from './Timetable'
import { DaySummary } from './DaySummary'
import { WeekSummary } from './WeekSummary'
import styles from './Reception.module.css'

type Props = {
  mode: 'summary' | 'book' | 'appointment'
  reference: Reference
  search: ReceptionSearch
  now: number
  today: string
  doctorId?: number
  monday: string
  slots: Slot[][]
  weekFailed?: boolean
  appointment?: AppointmentDto
  appointmentLoading: boolean
  onClose: () => void
  onMove: (appointment: AppointmentDto) => void
  onBook: (slotKey: string, doctorId: number) => void
  onPending: (pending: PendingSlot | null) => void
  onBooked: (appointmentId: number | undefined, doctorId: number, monday: string) => void
  day?: DayContext
}

export type DayContext = { departmentId?: number; doctors: DoctorDto[]; appointments: (AppointmentDto[] | undefined)[]; loading: boolean; dateKey: string }

export function Inspector({ mode, reference, search, now, today, doctorId, monday, slots, weekFailed, appointment, appointmentLoading, onClose, onMove, onBook, onPending, onBooked, day }: Props) {
  const { t } = useI18n()
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const title = mode === 'book' ? t.inspector.newBooking : mode === 'appointment' ? t.inspector.appointment : day ? t.inspector.thisDay : t.inspector.thisWeek
  const target = mode === 'book' ? `book:${search.book}` : mode === 'appointment' ? `appt:${search.appt}` : null
  const moving = search.move !== undefined

  useEffect(() => {
    if (!target) return
    const active = document.activeElement
    if (active && panel.current?.contains(active)) return
    if (active && active !== document.body && !active.closest('[role="grid"], [data-board], [role="toolbar"]')) return
    heading.current?.focus({ preventScroll: true })
  }, [target])

  useEffect(() => {
    if (mode === 'summary') return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (!(event.target instanceof Element)) return
      const inPanel = panel.current?.contains(event.target)
      const inGrid = !moving && event.target.closest('[role="grid"], [data-board]') !== null
      if (!inPanel && !inGrid) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, onClose, moving])

  return (
    <aside ref={panel} className={styles.inspector} aria-label={title} data-mode={mode}>
      <div className={styles.inspectorHead}>
        {mode !== 'summary' && (
          <Button variant="tertiary" size="sm" icon="arrowLeft" className={styles.backButton} onPress={onClose}>
            {t.inspector.back}
          </Button>
        )}
        <h2 ref={heading} tabIndex={-1} className={styles.inspectorTitle}>
          {title}
        </h2>
        {mode !== 'summary' && <IconButton icon="close" label={t.inspector.close} onPress={onClose} className={styles.closeButton} />}
      </div>
      <div className={styles.inspectorBody}>
        {mode === 'summary' && day && (
          <DaySummary
            reference={reference}
            departmentId={day.departmentId}
            doctors={day.doctors}
            appointments={day.appointments}
            loading={day.loading}
            dateKey={day.dateKey}
            now={now}
            onBook={onBook}
          />
        )}
        {mode === 'summary' && !day && <WeekSummary reference={reference} doctorId={doctorId} slots={slots} failed={weekFailed} now={now} monday={monday} onBook={onBook} />}
        {mode === 'book' && search.book && (
          <NewBooking
            key={search.patient ?? 'none'}
            reference={reference}
            now={now}
            today={today}
            book={search.book}
            slotDoctorId={search.book === 'new' ? undefined : (search.doctor ?? doctorId)}
            viewDoctorId={search.doctor ?? doctorId}
            initialPatientId={search.patient}
            onPickSlot={onBook}
            onPending={onPending}
            onBooked={onBooked}
          />
        )}
        {mode === 'appointment' &&
          (appointment ? (
            <AppointmentDetails appointment={appointment} reference={reference} now={now} onMove={onMove} />
          ) : appointmentLoading ? (
            <Skeleton lines={4} />
          ) : (
            <EmptyState icon="info" title={t.inspector.notLoadedTitle} compact>
              {t.inspector.notLoadedText}
            </EmptyState>
          ))}
      </div>
    </aside>
  )
}
