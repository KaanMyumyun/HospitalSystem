import { afterEach, describe, expect, it } from 'vitest'
import type { AppointmentDto } from '../../api/client'
import { setClinicTimeZone } from '../../lib/clinicTime'
import { countsByDay, nextVisit, nowLineIndex, unmarkedBefore, visitsOn } from './model'

afterEach(() => setClinicTimeZone('UTC'))

function visit(appointmentId: number, appointmentTime: string, status: AppointmentDto['status'] = 'Scheduled'): AppointmentDto {
  return {
    appointmentId,
    doctorId: 1,
    doctorName: 'dr.ivanova',
    patientId: appointmentId,
    patientName: `Patient ${appointmentId}`,
    patientPhoneNumber: '0888123456',
    appointmentTime,
    status,
  }
}

const day = [
  visit(3, '2026-12-08T11:00:00Z'),
  visit(1, '2026-12-08T08:00:00Z', 'Completed'),
  visit(2, '2026-12-08T09:00:00Z'),
  visit(4, '2026-12-08T12:00:00Z', 'Cancelled'),
  visit(5, '2026-12-09T08:00:00Z'),
]

describe('visitsOn', () => {
  it('keeps one clinic day, sorted by time', () => {
    expect(visitsOn(day, '2026-12-08').map((item) => item.appointmentId)).toEqual([1, 2, 3, 4])
  })

  it('uses the clinic time zone for the day boundary', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(visitsOn([visit(9, '2026-12-08T22:30:00Z')], '2026-12-09').map((item) => item.appointmentId)).toEqual([9])
  })
})

describe('countsByDay', () => {
  it('counts visits per day without cancellations', () => {
    const counts = countsByDay(day)
    expect(counts.get('2026-12-08')).toBe(3)
    expect(counts.get('2026-12-09')).toBe(1)
  })
})

describe('nextVisit', () => {
  const visits = visitsOn(day, '2026-12-08')

  it('finds the next unmarked visit', () => {
    expect(nextVisit(visits, Date.parse('2026-12-08T10:00:00Z'))).toEqual({ appointment: visits[2], started: false, minutes: 60 })
  })

  it('treats a visit that started a few minutes ago as current', () => {
    expect(nextVisit(visits, Date.parse('2026-12-08T09:05:00Z'))).toEqual({ appointment: visits[1], started: true, minutes: 5 })
  })

  it('moves on once the grace period has passed', () => {
    expect(nextVisit(visits, Date.parse('2026-12-08T09:11:00Z'))?.appointment.appointmentId).toBe(3)
  })

  it('returns null when nothing is left', () => {
    expect(nextVisit(visits, Date.parse('2026-12-08T13:00:00Z'))).toBeNull()
  })
})

describe('nowLineIndex and unmarkedBefore', () => {
  const visits = visitsOn(day, '2026-12-08')

  it('places the now line before the first future visit', () => {
    expect(nowLineIndex(visits, Date.parse('2026-12-08T09:30:00Z'))).toBe(2)
    expect(nowLineIndex(visits, Date.parse('2026-12-08T07:00:00Z'))).toBe(0)
    expect(nowLineIndex(visits, Date.parse('2026-12-08T23:00:00Z'))).toBe(4)
  })

  it('lists earlier visits nobody marked', () => {
    expect(unmarkedBefore(visits, Date.parse('2026-12-08T09:30:00Z')).map((item) => item.appointmentId)).toEqual([2])
  })
})
