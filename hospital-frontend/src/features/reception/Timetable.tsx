import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { singleKeyShortcuts, useSingleKeyShortcuts } from '../../app/preferences'
import type { AppointmentDto, ScheduleDto } from '../../api/client'
import { useI18n } from '../../i18n/useI18n'
import { dayOf } from '../../lib/calendar'
import { minutesOfDay } from '../../lib/dates'
import { firstOpenCell, isGridKey, nextCell, type Cell } from '../../lib/gridNav'
import { isMovable, visitStatus } from '../../lib/visit'
import type { Slot } from '../../types'
import { cx } from '../../ui/cx'
import { Pictogram } from '../../ui/Pictogram'
import { StatusTag } from '../../ui/Signage'
import { slotKeyOf } from './model'
import { slotLabel } from './slotLabel'
import styles from './Timetable.module.css'

export type PendingSlot = { slotKey: string; doctorId: number; patientName: string }

type Props = {
  label: string
  dayKeys: string[]
  slots: Slot[][]
  schedule: ScheduleDto
  now: number
  todayKey: string
  selectedAppointmentId?: number
  selectedSlotKey?: string
  pending?: PendingSlot | null
  movingId?: number
  isMoving: boolean
  focusKey?: string | null
  onSlot: (slot: Slot, element: HTMLElement) => void
  onDropMove?: (appointmentId: number, slot: Slot, element: HTMLElement) => void
  onStartMove?: (appointment: AppointmentDto) => void
  onWeek: (delta: number) => void
  onToday: () => void
}

const navigable = new Set(['available', 'booked', 'cancelled'])

function toMinutes(time: string) {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function Timetable({
  label,
  dayKeys,
  slots,
  schedule,
  now,
  todayKey,
  selectedAppointmentId,
  selectedSlotKey,
  pending,
  movingId,
  isMoving,
  focusKey,
  onSlot,
  onDropMove,
  onStartMove,
  onWeek,
  onToday,
}: Props) {
  const { t, fmt } = useI18n()
  const gridId = useId()
  const grid = useRef<HTMLDivElement>(null)
  const [focus, setFocus] = useState<Cell | null>(null)
  const shortcutsOn = useSingleKeyShortcuts()
  const [dragging, setDragging] = useState<number | null>(null)
  const [dropKey, setDropKey] = useState<string | null>(null)
  const carry = useRef<Cell | null>(null)
  const days = useMemo(() => dayKeys.map((key) => dayOf(key)), [dayKeys])
  const duration = schedule.slotDurationMin || 30
  const open = useMemo(() => slots.map((row) => row.map((slot) => navigable.has(slot.status))), [slots])

  const selectedCell = ((): Cell | null => {
    for (let r = 0; r < slots.length; r++) {
      const row = slots[r] ?? []
      for (let c = 0; c < row.length; c++) {
        const slot = row[c]
        if (!slot) continue
        if (selectedAppointmentId !== undefined && slot.appointment?.appointmentId === selectedAppointmentId && slot.status !== 'available') return { r, c }
        if (selectedSlotKey && slotKeyOf(slot.day, slot.time) === selectedSlotKey) return { r, c }
      }
    }
    return null
  })()

  const todayColumn = dayKeys.indexOf(todayKey)
  const nowMinutes = minutesOfDay(now)

  const tabCell = ((): Cell | null => {
    if (focus && open[focus.r]?.[focus.c]) return focus
    if (selectedCell) return selectedCell
    if (todayColumn >= 0) {
      for (let r = 0; r < slots.length; r++) {
        const slot = slots[r]?.[todayColumn]
        if (slot && navigable.has(slot.status) && toMinutes(slot.time) + duration > nowMinutes) return { r, c: todayColumn }
      }
    }
    return firstOpenCell(open)
  })()

  useEffect(() => {
    const cell = carry.current
    if (!cell) return
    const target = grid.current?.querySelector<HTMLElement>(`[data-r="${cell.r}"][data-c="${cell.c}"]`)
    if (!target || target === document.activeElement) return
    carry.current = null
    target.focus()
  })

  useEffect(() => {
    if (!focusKey) return
    grid.current?.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus()
  }, [focusKey])

  useEffect(() => {
    if (movingId === undefined) return
    const started = performance.now()
    let frame = 0
    const settle = () => {
      const active = document.activeElement
      if (active && active !== document.body) return
      const target = grid.current?.querySelector<HTMLElement>('[data-moving-self]') ?? grid.current?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')
      if (target && target.getClientRects().length > 0) {
        target.focus()
        return
      }
      if (performance.now() - started < 1000) frame = requestAnimationFrame(settle)
    }
    frame = requestAnimationFrame(settle)
    return () => cancelAnimationFrame(frame)
  }, [movingId])

  const focusCell = (cell: Cell) => {
    grid.current?.querySelector<HTMLElement>(`[data-r="${cell.r}"][data-c="${cell.c}"]`)?.focus()
  }

  const onKey = (event: KeyboardEvent<HTMLElement>, cell: Cell, slot: Slot) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (isGridKey(event.key)) {
      event.preventDefault()
      const next = nextCell(open, cell, event.key)
      if (next) focusCell(next)
      return
    }
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      carry.current = cell
      onWeek(event.key === 'PageUp' ? -1 : 1)
      return
    }
    if ((event.key === 't' || event.key === 'T') && singleKeyShortcuts()) {
      event.preventDefault()
      carry.current = cell
      onToday()
      return
    }
    if ((event.key === 'm' || event.key === 'M') && singleKeyShortcuts()) {
      if (!onStartMove || isMoving || slot.status !== 'booked' || !slot.appointment || !isMovable(slot.appointment, now)) return
      event.preventDefault()
      onStartMove(slot.appointment)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (navigable.has(slot.status)) onSlot(slot, event.currentTarget)
    }
  }

  const columnState = dayKeys.map((_, c) => {
    const statuses = slots.map((row) => row[c]?.status)
    if (statuses.length > 0 && statuses.every((status) => status === 'away' || status === 'past')) {
      return statuses.includes('away') ? 'away' : null
    }
    if (statuses.length > 0 && statuses.every((status) => status === 'off' || status === 'past')) return statuses.includes('off') ? 'off' : null
    return null
  })

  const awayReason = (dateKey: string) =>
    (schedule.timeOff ?? []).find((entry) => entry.firstDay <= dateKey && dateKey <= entry.lastDay)?.reason ?? null

  return (
    <div
      ref={grid}
      role="grid"
      aria-label={label}
      aria-rowcount={slots.length + 1}
      aria-colcount={dayKeys.length + 1}
      className={styles.grid}
      style={{ '--days': dayKeys.length } as CSSProperties}
      data-moving={isMoving || dragging !== null || undefined}
    >
      <div role="row" aria-rowindex={1} className={styles.headRow}>
        <div role="columnheader" aria-colindex={1} className={styles.corner}>
          <span className="visually-hidden">{t.slots.time}</span>
        </div>
        {days.map((day, c) => {
          const key = dayKeys[c] ?? ''
          const isToday = key === todayKey
          const state = columnState[c]
          return (
            <div key={key} role="columnheader" aria-colindex={c + 2} className={styles.dayHead} data-today={isToday || undefined}>
              <span className="visually-hidden">
                {fmt.longDate(day)}
                {isToday ? `, ${t.reception.today}` : ''}
                {state === 'away' ? `, ${t.slots.awayLabel}` : state === 'off' ? `, ${t.slots.offLabel}` : ''}
              </span>
              <span className={styles.dayName} aria-hidden="true">
                {fmt.weekdayShort(day)}
              </span>
              <span className={styles.dayNumber} aria-hidden="true">
                {fmt.dayOfMonth(day)}
              </span>
              {isToday && (
                <span className={styles.todayTag} aria-hidden="true">
                  {t.reception.today}
                </span>
              )}
              {state && (
                <span className={styles.dayNote} aria-hidden="true">
                  {state === 'away' ? t.slots.awayLabel : t.slots.offLabel}
                </span>
              )}
            </div>
          )
        })}
      </div>
      {slots.map((row, r) => {
        const time = row[0]?.time ?? ''
        const minutes = toMinutes(time)
        const isHour = minutes % 60 === 0
        const nowInRow = todayColumn >= 0 && nowMinutes >= minutes && nowMinutes < minutes + duration
        const nowFraction = nowInRow ? (nowMinutes - minutes) / duration : 0
        return (
          <div key={time || r} role="row" aria-rowindex={r + 2} className={styles.row} data-hour={isHour || undefined}>
            <div role="rowheader" aria-colindex={1} className={styles.timeHead} data-hour={isHour || undefined}>
              <span className={styles.timeText}>{isHour ? time : `:${time.slice(3)}`}</span>
              <span className="visually-hidden">{isHour ? '' : time}</span>
              {nowInRow && <span className={styles.nowDot} style={{ '--now': nowFraction } as CSSProperties} aria-hidden="true" />}
            </div>
            {row.map((slot, c) => {
              const key = slotKeyOf(slot.day, slot.time)
              const cell = { r, c }
              const isTab = tabCell?.r === r && tabCell.c === c
              const isPending = pending?.slotKey === key && slot.status === 'available'
              const status = isPending ? 'pending' : slot.status
              const appointment = slot.status === 'booked' || slot.status === 'cancelled' ? slot.appointment : undefined
              const visit = appointment ? visitStatus(appointment, now) : null
              const selected = selectedCell?.r === r && selectedCell.c === c
              const above = slots[r - 1]?.[c]?.status
              const firstOfRun = above !== slot.status
              const ghostId = slot.ghost ? `${gridId}-ghost-${r}-${c}` : undefined
              const isNowCell = nowInRow && c === todayColumn
              const note = slot.status === 'away' ? awayReason(dayKeys[c] ?? '') : null
              const draggable = onDropMove !== undefined && !isMoving && slot.status === 'booked' && appointment !== undefined && isMovable(appointment, now)
              const droppable = dragging !== null && status === 'available'
              const name = isPending ? `${slotLabel(slot, t, fmt, now, false)} (${t.slots.saving}, ${pending.patientName})` : slotLabel(slot, t, fmt, now, isMoving, note)
              return (
                <div
                  key={key}
                  role="gridcell"
                  aria-colindex={c + 2}
                  aria-label={name}
                  aria-describedby={ghostId}
                  aria-selected={selected || undefined}
                  aria-disabled={!navigable.has(slot.status) || undefined}
                  tabIndex={isTab ? 0 : -1}
                  data-r={r}
                  data-c={c}
                  data-key={key}
                  data-status={status}
                  data-visit={visit ?? undefined}
                  data-today={c === todayColumn || undefined}
                  data-selected={selected || undefined}
                  data-moving-self={(movingId !== undefined && appointment?.appointmentId === movingId) || undefined}
                  data-first={firstOfRun || undefined}
                  className={cx(styles.cell, isNowCell && styles.nowCell)}
                  style={isNowCell ? ({ '--now': nowFraction } as CSSProperties) : undefined}
                  onFocus={() => setFocus(cell)}
                  onClick={(event) => {
                    if (navigable.has(slot.status)) onSlot(slot, event.currentTarget)
                  }}
                  onKeyDown={(event) => onKey(event, cell, slot)}
                  draggable={draggable || undefined}
                  aria-keyshortcuts={onStartMove && shortcutsOn && !isMoving && slot.status === 'booked' && appointment && isMovable(appointment, now) ? 'M' : undefined}
                  data-drop={dropKey === key || undefined}
                  onDragStart={
                    draggable
                      ? (event) => {
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', appointment.patientName)
                          setDragging(appointment.appointmentId)
                        }
                      : undefined
                  }
                  onDragEnd={
                    draggable
                      ? () => {
                          setDragging(null)
                          setDropKey(null)
                        }
                      : undefined
                  }
                  onDragOver={
                    droppable
                      ? (event) => {
                          event.preventDefault()
                          event.dataTransfer.dropEffect = 'move'
                          setDropKey(key)
                        }
                      : undefined
                  }
                  onDragLeave={droppable ? () => setDropKey((value) => (value === key ? null : value)) : undefined}
                  onDrop={
                    droppable
                      ? (event) => {
                          event.preventDefault()
                          const id = dragging
                          setDragging(null)
                          setDropKey(null)
                          if (id !== null) onDropMove?.(id, slot, event.currentTarget)
                        }
                      : undefined
                  }
                >
                  {status === 'available' && (
                    <>
                      <span className={styles.slotTime}>{slot.time}</span>
                      {slot.ghost && (
                        <>
                          <span className={styles.ghost} data-name={slot.ghost.patientName} aria-hidden="true" />
                          <span className="visually-hidden" id={ghostId}>
                            {t.slots.ghost} {slot.ghost.patientName}
                          </span>
                        </>
                      )}
                      <span className={styles.add} aria-hidden="true">
                        <Pictogram name={isMoving || dragging !== null ? 'move' : 'plus'} size={16} />
                        {isMoving || dragging !== null ? t.slots.moveHereShort : t.slots.book}
                      </span>
                    </>
                  )}
                  {status === 'pending' && (
                    <>
                      <span className={styles.meta}>{t.slots.saving}</span>{' '}
                      <span className={styles.name}>{pending?.patientName}</span>
                    </>
                  )}
                  {status === 'booked' && appointment && visit && (
                    <>
                      <span className={styles.meta}>{slot.time}</span>{' '}
                      <span className={styles.name}>{appointment.patientName}</span>
                      {visit !== 'booked' && (
                        <>
                          {' '}
                          <span className={styles.tag}>
                            <StatusTag status={visit} size="sm" />
                          </span>
                        </>
                      )}
                    </>
                  )}
                  {status === 'cancelled' && appointment && <span className={styles.ghost}>{appointment.patientName}</span>}
                  {status === 'break' && firstOfRun && (
                    <span className={styles.note}>
                      <Pictogram name="coffee" size={16} />
                      {t.slots.breakLabel}
                    </span>
                  )}
                  {status === 'away' && firstOfRun && (
                    <span className={styles.awayNote}>
                      <span className={styles.note}>{t.slots.awayLabel}</span>
                      {note && (
                        <>
                          {' '}
                          <span className={styles.noteDetail}>{note}</span>
                        </>
                      )}
                    </span>
                  )}
                  {status === 'off' && firstOfRun && r === 0 && <span className={styles.note}>{t.slots.offLabel}</span>}
                  {status === 'paused' && <span className={styles.slotTime}>{slot.time}</span>}
                  {status === 'loading' && <span className={styles.shimmer} aria-hidden="true" />}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
