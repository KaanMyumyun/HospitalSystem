import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AppointmentDto, ScheduleDto } from '../../api/client'
import { setSingleKeyShortcuts } from '../../app/preferences'
import { dayOf, weekKeys } from '../../lib/calendar'
import { buildSlotGrid } from '../../lib/schedule'
import { Timetable } from './Timetable'

const schedule: ScheduleDto = {
  scheduleId: 1,
  doctorId: 7,
  startTime: '2026-01-01T09:00:00Z',
  endTime: '2026-01-01T11:00:00Z',
  slotDurationMin: 30,
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  breakStartMinute: null,
  breakEndMinute: null,
  timeOff: [],
}

const booked: AppointmentDto = {
  appointmentId: 31,
  doctorId: 7,
  doctorName: 'Maria Ivanova',
  patientId: 5,
  patientName: 'Ivan Petrov',
  patientPhoneNumber: '0888123456',
  appointmentTime: '2026-11-17T10:00:00Z',
  status: 'Scheduled',
  cancellationReason: null,
} as AppointmentDto

const dayKeys = weekKeys('2026-11-16', 5)
const now = Date.parse('2026-11-16T09:40:00Z')

function renderGrid(overrides: Partial<Parameters<typeof Timetable>[0]> = {}) {
  const handlers = { onSlot: vi.fn(), onWeek: vi.fn(), onToday: vi.fn() }
  const slots = buildSlotGrid(schedule, 7, [booked], dayKeys.map((key) => dayOf(key)), now)
  render(
    <Timetable
      label="Maria Ivanova, week of 16 November"
      dayKeys={dayKeys}
      slots={slots}
      schedule={schedule}
      now={now}
      todayKey="2026-11-16"
      isMoving={false}
      {...handlers}
      {...overrides}
    />,
  )
  return handlers
}

describe('Timetable', () => {
  it('names every slot by day, time and state', () => {
    renderGrid()
    expect(screen.getByRole('grid', { name: 'Maria Ivanova, week of 16 November' })).toBeTruthy()
    expect(screen.getByRole('gridcell', { name: 'Monday 16 November, 10:00: open' })).toBeTruthy()
    expect(screen.getByRole('gridcell', { name: 'Monday 16 November, 09:00: past' })).toBeTruthy()
    expect(screen.getByRole('gridcell', { name: 'Tuesday 17 November, 10:00: Ivan Petrov, booked' })).toBeTruthy()
  })

  it('puts the one tab stop on the next open slot today', () => {
    renderGrid()
    const stops = screen.getAllByRole('gridcell').filter((cell) => cell.tabIndex === 0)
    expect(stops).toHaveLength(1)
    expect(stops[0]?.getAttribute('aria-label')).toBe('Monday 16 November, 10:00: open')
  })

  it('moves with the arrow keys, skipping slots that cannot be used', () => {
    renderGrid()
    const start = screen.getByRole('gridcell', { name: 'Monday 16 November, 10:00: open' })
    start.focus()
    fireEvent.keyDown(start, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(start)
    fireEvent.keyDown(start, { key: 'ArrowRight' })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Tuesday 17 November, 10:00: Ivan Petrov, booked')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Tuesday 17 November, 10:30: open')
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Friday 20 November, 10:30: open')
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Monday 16 November, 10:30: open')
  })

  it('opens a slot with Enter, pages weeks, and jumps to today with T', () => {
    const { onSlot, onWeek, onToday } = renderGrid()
    const cell = screen.getByRole('gridcell', { name: 'Monday 16 November, 10:00: open' })
    fireEvent.keyDown(cell, { key: 'Enter' })
    expect(onSlot).toHaveBeenCalledWith(expect.objectContaining({ time: '10:00', status: 'available' }), cell)
    fireEvent.keyDown(cell, { key: 'PageDown' })
    expect(onWeek).toHaveBeenCalledWith(1)
    fireEvent.keyDown(cell, { key: 'PageUp' })
    expect(onWeek).toHaveBeenCalledWith(-1)
    fireEvent.keyDown(cell, { key: 't' })
    expect(onToday).toHaveBeenCalledTimes(1)
  })

  it('starts moving the focused future booking with M, unless single keys are off', () => {
    const onStartMove = vi.fn()
    renderGrid({ onStartMove })
    const bookedCell = screen.getByRole('gridcell', { name: 'Tuesday 17 November, 10:00: Ivan Petrov, booked' })
    const openCell = screen.getByRole('gridcell', { name: 'Monday 16 November, 10:00: open' })
    expect(bookedCell.getAttribute('aria-keyshortcuts')).toBe('M')
    expect(openCell.getAttribute('aria-keyshortcuts')).toBeNull()
    fireEvent.keyDown(openCell, { key: 'm' })
    expect(onStartMove).not.toHaveBeenCalled()
    fireEvent.keyDown(bookedCell, { key: 'm' })
    expect(onStartMove).toHaveBeenCalledWith(booked)

    onStartMove.mockClear()
    setSingleKeyShortcuts(false)
    try {
      fireEvent.keyDown(bookedCell, { key: 'M' })
      expect(onStartMove).not.toHaveBeenCalled()
    } finally {
      setSingleKeyShortcuts(true)
    }
  })

  it('ignores clicks on slots that cannot be booked', () => {
    const { onSlot } = renderGrid()
    fireEvent.click(screen.getByRole('gridcell', { name: 'Monday 16 November, 09:00: past' }))
    expect(onSlot).not.toHaveBeenCalled()
  })

  it('says "move here" on open slots while a booking is being moved', () => {
    renderGrid({ isMoving: true, movingId: 31 })
    expect(screen.getByRole('gridcell', { name: /^Monday 16 November, 10:00: open, move here/ })).toBeTruthy()
  })
})
