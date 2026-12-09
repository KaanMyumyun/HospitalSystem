import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppointmentDto } from '../../api/client'
import { announce } from '../../app/announce'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import type { ReceptionSearch } from '../../app/search'
import { useWeekAppointments, weekQuery } from '../../data/appointments'
import { useCan } from '../../data/can'
import { useReference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { addDays, dayOf, mondayOf, todayKey as clinicToday } from '../../lib/calendar'
import { personName } from '../../lib/names'
import { buildSlotGrid } from '../../lib/schedule'
import type { Slot } from '../../types'
import { Button, IconButton } from '../../ui/Button'
import { Segmented } from '../../ui/Choice'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Select } from '../../ui/Select'
import { ZoneTile } from '../../ui/Signage'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import { toast } from '../../ui/toastQueue'
import { DayBoard } from './DayBoard'
import { DoctorDirectory } from './DoctorDirectory'
import { Inspector } from './Inspector'
import { lastDepartment, lastDoctor, pickDoctor, rememberDepartment, rememberDoctor, slotKeyOf, weekDayKeys, withoutBookings } from './model'
import { MoveConfirm } from './MoveConfirm'
import { Timetable, type PendingSlot } from './Timetable'
import styles from './Reception.module.css'

type MoveTarget = { slot: Slot; doctorId: number; element: HTMLElement; dropped?: boolean }

export function Reception() {
  const { t, fmt } = useI18n()
  useDocumentTitle(t.nav.reception)
  const search = useSearch({ from: '/app/reception' })
  const navigate = useNavigate({ from: '/reception' })
  const router = useRouter()
  const client = useQueryClient()
  const now = useNow()
  const can = useCan()
  const reference = useReference()
  const data = reference.data
  const today = clinicToday(now)
  const view = search.view ?? 'week'

  const doctor = data ? pickDoctor(data.doctors, data.schedules, search.doctor ?? lastDoctor()) : undefined
  const doctorId = doctor?.doctorId
  const schedule = data?.schedule(doctorId)
  const monday = search.week ?? mondayOf(today)
  const date = search.date ?? today
  const departmentId = search.dept ?? lastDepartment() ?? doctor?.departmentId ?? data?.departments[0]?.id
  const department = data?.department(departmentId)

  const week = useWeekAppointments(view === 'week' ? doctorId : undefined, monday)

  const boardDoctors = data && view === 'day' ? data.doctors.filter((item) => item.departmentId === departmentId && (item.isActive || data.schedule(item.doctorId))) : []
  const boardMonday = mondayOf(date)
  const board = useQueries({
    queries: boardDoctors.map((item) => ({ ...weekQuery(item.doctorId, boardMonday), refetchInterval: 60_000, enabled: can.readAppointments })),
  })

  const staleQueries = view === 'week' ? (week.isRefetchError ? [week] : []) : board.filter((query) => query.isRefetchError)
  const staleSince = staleQueries.length > 0 ? Math.min(...staleQueries.map((query) => query.dataUpdatedAt)) : 0
  const staleNote = staleSince > 0 && (
    <div className={styles.staleNote} role="status">
      <span>{t.reception.refreshFailed(fmt.time(new Date(staleSince)))}</span>
      <Button size="sm" variant="secondary" icon="refresh" onPress={() => staleQueries.forEach((query) => void query.refetch())}>
        {t.common.retry}
      </Button>
    </div>
  )

  const [pending, setPending] = useState<PendingSlot | null>(null)
  const [moving, setMoving] = useState<AppointmentDto | null>(null)
  const [moveTarget, setMoveTarget] = useState<MoveTarget | null>(null)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const returnKey = useRef<string | null>(null)
  const pushed = useRef(false)

  useEffect(() => {
    if (search.doctor) rememberDoctor(search.doctor)
  }, [search.doctor])

  useEffect(() => {
    if (search.dept) rememberDepartment(search.dept)
  }, [search.dept])

  useEffect(() => {
    if (!search.appt && !search.book) pushed.current = false
  }, [search.appt, search.book])

  useEffect(() => {
    if (view !== 'week' || doctorId === undefined || !week.data) return
    void client.prefetchQuery(weekQuery(doctorId, addDays(monday, 7)))
    void client.prefetchQuery(weekQuery(doctorId, addDays(monday, -7)))
  }, [client, view, doctorId, monday, week.data])

  const firstAnnouncement = useRef(true)
  const doctorLabel = doctor ? personName(doctor.name) : ''
  const lastDayOfWeek = dayOf(addDays(monday, 6))
  const weekLabel = fmt.weekRange(dayOf(monday), lastDayOfWeek)
  const dayLabel = fmt.longDate(dayOf(date))
  useEffect(() => {
    if (firstAnnouncement.current) {
      firstAnnouncement.current = false
      return
    }
    announce(view === 'week' ? t.reception.announceWeek(doctorLabel, weekLabel) : t.reception.announceDay(department?.name ?? '', dayLabel))
  }, [view, doctorLabel, weekLabel, dayLabel, department?.name, t])

  const setSearch = (patch: Partial<ReceptionSearch>, replace = false) =>
    navigate({ to: '/reception', search: (previous) => ({ ...previous, ...patch }), replace })

  const allLoaded = useMemo(() => [week.data, ...board.map((query) => query.data)], [week.data, board])
  const findLoaded = (appointmentId: number | undefined) => {
    if (appointmentId === undefined) return undefined
    for (const list of allLoaded) {
      const found = list?.find((item) => item.appointmentId === appointmentId)
      if (found) return found
    }
    return undefined
  }
  const selected = findLoaded(search.appt)
  const movingAppointment = search.move ? (moving?.appointmentId === search.move ? moving : findLoaded(search.move)) : undefined
  const loadedOnce = view === 'week' ? week.isSuccess : board.every((query) => query.isSuccess)

  useEffect(() => {
    if (!search.move || movingAppointment || !loadedOnce) return
    toast.info(t.reception.moveLinkStale)
    void navigate({ to: '/reception', search: (previous) => ({ ...previous, move: undefined }), replace: true })
  }, [search.move, movingAppointment, loadedOnce, navigate, t])

  useEffect(() => {
    if (!search.move) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        void navigate({ to: '/reception', search: (previous) => ({ ...previous, move: undefined }), replace: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [search.move, navigate])

  const openInspector = (patch: Partial<ReceptionSearch>) => {
    const isOpen = Boolean(search.appt || search.book)
    if (!isOpen) pushed.current = true
    void setSearch(patch, isOpen)
  }

  const closeInspector = () => {
    if (pushed.current) {
      pushed.current = false
      router.history.back()
    } else {
      void setSearch({ appt: undefined, book: undefined, patient: undefined }, true)
    }
    setFocusKey(returnKey.current)
  }

  const onSlot = (slot: Slot, element: HTMLElement, slotDoctorId: number) => {
    const key = slotKeyOf(slot.day, slot.time)
    returnKey.current = key
    setFocusKey(null)
    if (slot.status === 'available') {
      if (movingAppointment) {
        setMoveTarget({ slot, doctorId: slotDoctorId, element })
        return
      }
      openInspector({ book: key, appt: undefined, doctor: slotDoctorId === doctorId ? search.doctor : slotDoctorId })
      return
    }
    if (slot.appointment) {
      openInspector({ appt: slot.appointment.appointmentId, book: undefined, doctor: slotDoctorId === doctorId ? search.doctor : slotDoctorId })
    }
  }

  const startMove = (appointment: AppointmentDto) => {
    setMoving(appointment)
    void setSearch({ move: appointment.appointmentId, appt: undefined, book: undefined }, true)
    pushed.current = false
  }

  const dropMove = (appointmentId: number, slot: Slot, element: HTMLElement, slotDoctorId: number) => {
    const appointment = findLoaded(appointmentId)
    if (!appointment) return
    returnKey.current = slotKeyOf(slot.day, slot.time)
    setMoving(appointment)
    setMoveTarget({ slot, doctorId: slotDoctorId, element, dropped: true })
    void setSearch({ move: appointmentId, appt: undefined, book: undefined }, true)
    pushed.current = false
  }

  const stopMove = () => {
    setMoveTarget(null)
    void setSearch({ move: undefined }, true)
  }

  const goWeek = (delta: number) => {
    if (view === 'week') void setSearch({ week: addDays(monday, delta * 7) === mondayOf(today) ? undefined : addDays(monday, delta * 7) })
    else void setSearch({ date: addDays(date, delta) === today ? undefined : addDays(date, delta) })
  }

  const goToday = () => {
    if (view === 'week') void setSearch({ week: undefined })
    else void setSearch({ date: undefined })
  }

  const dayKeys = schedule ? weekDayKeys(schedule, week.data, monday) : []
  const paused = doctor?.isActive === false
  const built = schedule && doctorId !== undefined ? buildSlotGrid(schedule, doctorId, week.data ?? null, dayKeys.map((key) => dayOf(key)), now) : []
  const slots = paused ? built.map(withoutBookings) : built

  const inspectorMode = search.book ? 'book' : search.appt ? 'appointment' : 'summary'
  const zone = data?.zone(doctor?.departmentId)

  const heading = (
    <PageHeading
      title={t.nav.reception}
      size="compact"
      subtitle={
        view === 'week' && doctor && zone ? (
          <>
            <ZoneTile code={zone.code} hue={zone.hue} />
            <span className={styles.subtitleStrong}>{personName(doctor.name)}</span>
            <span>{data?.department(doctor.departmentId)?.name}</span>
          </>
        ) : view === 'day' && department ? (
          <>
            <ZoneTile code={data?.zone(department.id).code ?? ''} hue={data?.zone(department.id).hue ?? 0} />
            <span className={styles.subtitleStrong}>{department.name}</span>
          </>
        ) : null
      }
    />
  )

  if (reference.error) {
    return (
      <Page width="full">
        {heading}
        <ErrorState message={describeError(reference.error)} onRetry={reference.refetch} />
      </Page>
    )
  }

  if (!data) {
    return (
      <Page width="full">
        {heading}
        <Skeleton lines={8} />
      </Page>
    )
  }

  if (data.doctors.length === 0) {
    return (
      <Page width="full">
        {heading}
        <EmptyState icon="stethoscope" title={t.reception.noDoctorsTitle}>
          {t.reception.noDoctorsText}
        </EmptyState>
      </Page>
    )
  }

  const rangeLabel = view === 'week' ? weekLabel : [fmt.relativeDay(dayOf(date), now), dayLabel].filter(Boolean).join(' · ')
  const isCurrent = view === 'week' ? monday === mondayOf(today) : date === today

  return (
    <Page width="full" className={styles.page} fillScreen>
      {heading}
      <div className={styles.toolbar} role="toolbar" aria-label={t.reception.toolbar} data-inspector={inspectorMode}>
        <div className={styles.dateNav}>
          <IconButton icon="chevronLeft" label={view === 'week' ? t.reception.previousWeek : t.reception.previousDay} variant="secondary" onPress={() => goWeek(-1)} />
          <Button variant="secondary" onPress={goToday} isDisabled={isCurrent}>
            {t.reception.today}
          </Button>
          <IconButton icon="chevronRight" label={view === 'week' ? t.reception.nextWeek : t.reception.nextDay} variant="secondary" onPress={() => goWeek(1)} />
          <h2 className={styles.rangeLabel} aria-live="polite">
            {rangeLabel}
          </h2>
        </div>
        <Segmented
          label={t.reception.view}
          value={view}
          onChange={(next) => void setSearch({ view: next === 'week' ? undefined : 'day', appt: undefined, book: search.book === 'new' ? 'new' : undefined })}
          options={[
            { id: 'week', label: t.reception.week, icon: 'calendar' },
            { id: 'day', label: t.reception.day, icon: 'list' },
          ]}
        />
        {view === 'week' ? (
          <div className={styles.doctorPicker}>
            <Select
              label={t.reception.doctor}
              hideLabel
              value={doctorId ?? null}
              onChange={(id) => void setSearch({ doctor: id, appt: undefined, book: search.book === 'new' ? 'new' : undefined })}
              options={data.doctors.map((item) => ({ id: item.doctorId, label: personName(item.name), description: data.department(item.departmentId)?.name }))}
            />
          </div>
        ) : (
          <div className={styles.departmentPicker}>
            <Select
              label={t.reception.department}
              hideLabel
              value={departmentId ?? null}
              onChange={(id) => void setSearch({ dept: id, appt: undefined })}
              options={data.departments.map((item) => ({ id: item.id, label: `${data.zone(item.id).code} · ${item.name}` }))}
            />
          </div>
        )}
        <div className={styles.toolbarEnd}>
          {can.book ? (
            <Button variant="primary" icon="plus" onPress={() => openInspector({ book: 'new', appt: undefined })}>
              {t.reception.newBooking}
            </Button>
          ) : (
            <LockedAction icon="plus">{t.reception.newBooking}</LockedAction>
          )}
        </div>
      </div>

      {movingAppointment && (
        <div className={styles.moveBanner} role="status">
          <span className={styles.moveText}>
            {t.reception.moving(
              movingAppointment.patientName,
              `${fmt.mediumDate(new Date(movingAppointment.appointmentTime))}, ${fmt.time(new Date(movingAppointment.appointmentTime))}`,
            )}
          </span>
          <Button variant="secondary" size="sm" icon="close" onPress={stopMove}>
            {t.reception.stopMoving}
          </Button>
        </div>
      )}

      <div className={styles.layout} data-view={view} data-inspector={inspectorMode}>
        {view === 'week' && <DoctorDirectory reference={data} selectedId={doctorId} todayKey={today} monday={monday} />}

        <section className={styles.board} aria-label={view === 'week' ? t.reception.weekRegion(doctorLabel) : t.reception.dayRegion(department?.name ?? '')}>
          {view === 'week' ? (
            !schedule || doctorId === undefined ? (
              <EmptyState icon="clock" title={t.reception.noScheduleTitle(doctorLabel)}>
                {t.reception.noScheduleText}
              </EmptyState>
            ) : week.error && !week.data ? (
              <ErrorState message={describeError(week.error)} onRetry={() => void week.refetch()} />
            ) : (
              <div className={styles.scroller} aria-busy={week.isFetching || undefined}>
                {staleNote}
                {paused && (
                  <p className={styles.pausedNote} role="note">
                    {t.reception.pausedNote(doctorLabel)}
                  </p>
                )}
                <Timetable
                  label={t.reception.gridLabel(doctorLabel, weekLabel)}
                  dayKeys={dayKeys}
                  slots={slots}
                  schedule={schedule}
                  now={now}
                  todayKey={today}
                  selectedAppointmentId={search.appt}
                  selectedSlotKey={search.book && search.book !== 'new' ? search.book : undefined}
                  pending={pending?.doctorId === doctorId ? pending : null}
                  movingId={movingAppointment?.appointmentId}
                  isMoving={Boolean(movingAppointment)}
                  focusKey={search.appt || search.book ? null : focusKey}
                  onSlot={(slot, element) => onSlot(slot, element, doctorId)}
                  onDropMove={can.book ? (appointmentId, slot, element) => dropMove(appointmentId, slot, element, doctorId) : undefined}
                  onStartMove={can.book ? startMove : undefined}
                  onWeek={goWeek}
                  onToday={goToday}
                />
              </div>
            )
          ) : (
            <div className={styles.scroller}>
              {staleNote}
              <DayBoard
                reference={data}
                doctors={boardDoctors}
                queries={board}
                dateKey={date}
                now={now}
                selectedAppointmentId={search.appt}
                selectedSlotKey={search.book && search.book !== 'new' ? search.book : undefined}
                selectedDoctorId={search.doctor}
                pending={pending}
                isMoving={Boolean(movingAppointment)}
                movingId={movingAppointment?.appointmentId}
                onSlot={onSlot}
              />
            </div>
          )}
        </section>

        <Inspector
          mode={inspectorMode}
          reference={data}
          search={search}
          now={now}
          today={today}
          doctorId={doctorId}
          monday={monday}
          slots={slots}
          weekFailed={Boolean(week.error && !week.data)}
          appointment={selected}
          appointmentLoading={Boolean(search.appt) && !selected && !loadedOnce}
          onClose={closeInspector}
          onMove={startMove}
          onBook={(key, slotDoctorId) => openInspector({ book: key, doctor: slotDoctorId === doctorId ? search.doctor : slotDoctorId })}
          onPending={setPending}
          day={
            view === 'day'
              ? {
                  departmentId,
                  doctors: boardDoctors,
                  appointments: board.map((query) => query.data),
                  loading: board.some((query) => query.isLoading),
                  dateKey: date,
                }
              : undefined
          }
          onBooked={(appointmentId, bookedDoctorId, bookedMonday) => {
            setPending(null)
            void setSearch(
              {
                book: undefined,
                patient: undefined,
                appt: appointmentId,
                doctor: bookedDoctorId === doctorId ? search.doctor : bookedDoctorId,
                week: view === 'week' ? (bookedMonday === mondayOf(today) ? undefined : bookedMonday) : search.week,
              },
              true,
            )
          }}
        />
      </div>

      {moveTarget && movingAppointment && (
        <MoveConfirm
          appointment={movingAppointment}
          target={moveTarget.slot}
          targetDoctorId={moveTarget.doctorId}
          reference={data}
          triggerRef={{ current: moveTarget.element }}
          onClose={() => (moveTarget.dropped ? stopMove() : setMoveTarget(null))}
          onMoved={(appointmentId) => {
            setMoveTarget(null)
            setMoving(null)
            void setSearch({ move: undefined, appt: appointmentId, doctor: moveTarget.doctorId === doctorId ? search.doctor : moveTarget.doctorId }, true)
          }}
        />
      )}
    </Page>
  )
}
