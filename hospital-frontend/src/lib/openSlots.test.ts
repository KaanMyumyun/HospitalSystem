import { afterEach, describe, expect, it } from 'vitest'
import type { AppointmentDto, ScheduleDto } from '../api/client'
import { setClinicTimeZone } from './clinicTime'
import { groupByDay, inPartOfDay, mergeOpenings, openingsFor } from './openSlots'

afterEach(() => setClinicTimeZone('UTC'))

const schedule: ScheduleDto = {
  scheduleId: 1,
  doctorId: 7,
  startTime: '2026-01-01T09:00:00Z',
  endTime: '2026-01-01T12:00:00Z',
  slotDurationMin: 60,
  workingDays: ['Monday', 'Tuesday', 'Wednesday'],
  breakStartMinute: 10 * 60,
  breakEndMinute: 11 * 60,
  timeOff: [{ timeOffId: 1, firstDay: '2026-12-09', lastDay: '2026-12-09', reason: 'Course' }],
}

function booking(time: string, overrides: Partial<AppointmentDto> = {}): AppointmentDto {
  return {
    appointmentId: 1,
    doctorId: 7,
    doctorName: 'Dr Test',
    patientId: 1,
    patientName: 'Ivan Petrov',
    patientPhoneNumber: '0888123456',
    appointmentTime: time,
    status: 'Scheduled',
    ...overrides,
  }
}

describe('openingsFor', () => {
  it('lists open slots on working days, skipping the break, time off, bookings and the past', () => {
    setClinicTimeZone('Europe/Sofia')
    const now = new Date('2026-12-07T07:30:00Z').getTime()
    const taken = [booking('2026-12-08T07:00:00Z'), booking('2026-12-08T09:00:00Z', { status: 'Cancelled' })]
    const openings = openingsFor(schedule, taken, '2026-12-07', 7, now)
    expect(openings.map((opening) => opening.start.toISOString())).toEqual([
      '2026-12-07T09:00:00.000Z',
      '2026-12-08T09:00:00.000Z',
    ])
  })

  it('ignores bookings of other doctors', () => {
    setClinicTimeZone('UTC')
    const now = new Date('2026-12-06T00:00:00Z').getTime()
    const openings = openingsFor(schedule, [booking('2026-12-07T09:00:00Z', { doctorId: 99 })], '2026-12-07', 1, now)
    expect(openings.map((opening) => opening.minutes)).toEqual([9 * 60, 11 * 60])
  })
})

describe('mergeOpenings', () => {
  it('sorts the openings of several doctors by time and keeps the chosen part of the day', () => {
    setClinicTimeZone('UTC')
    const now = new Date('2026-12-06T00:00:00Z').getTime()
    const other = { ...schedule, doctorId: 8, startTime: '2026-01-01T08:00:00Z', breakStartMinute: null, breakEndMinute: null }
    const lists = [openingsFor(schedule, [], '2026-12-07', 1, now), openingsFor(other, [], '2026-12-07', 1, now)]
    const morning = mergeOpenings(lists, 'morning')
    expect(morning.map((opening) => `${opening.doctorId}@${opening.minutes / 60}`)).toEqual([
      '8@8',
      '7@9',
      '8@9',
      '8@10',
      '7@11',
      '8@11',
    ])
    expect(mergeOpenings(lists, 'afternoon')).toEqual([])
  })

  it('groups openings by day, in order', () => {
    setClinicTimeZone('UTC')
    const now = new Date('2026-12-06T00:00:00Z').getTime()
    const groups = groupByDay(openingsFor(schedule, [], '2026-12-07', 2, now))
    expect(groups.map((group) => [group.dateKey, group.openings.length])).toEqual([
      ['2026-12-07', 2],
      ['2026-12-08', 2],
    ])
  })
})

describe('inPartOfDay', () => {
  it('splits the day at noon', () => {
    expect(inPartOfDay(11 * 60 + 59, 'morning')).toBe(true)
    expect(inPartOfDay(12 * 60, 'morning')).toBe(false)
    expect(inPartOfDay(12 * 60, 'afternoon')).toBe(true)
    expect(inPartOfDay(3, 'any')).toBe(true)
  })
})
