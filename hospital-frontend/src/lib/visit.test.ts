import { describe, expect, it } from 'vitest'
import { isMarkable, isMovable, visitStatus } from './visit'

const now = Date.parse('2026-12-08T10:00:00Z')

describe('visitStatus', () => {
  it('names each status the way the whole app shows it', () => {
    expect(visitStatus({ status: 'Scheduled', appointmentTime: '2026-12-08T11:00:00Z' }, now)).toBe('booked')
    expect(visitStatus({ status: 'Scheduled', appointmentTime: '2026-12-08T09:00:00Z' }, now)).toBe('notMarked')
    expect(visitStatus({ status: 'Completed', appointmentTime: '2026-12-08T09:00:00Z' }, now)).toBe('seen')
    expect(visitStatus({ status: 'NoShow', appointmentTime: '2026-12-08T09:00:00Z' }, now)).toBe('noShow')
    expect(visitStatus({ status: 'Cancelled', appointmentTime: '2026-12-08T11:00:00Z' }, now)).toBe('cancelled')
  })

  it('treats a visit starting right now as needing a mark', () => {
    expect(visitStatus({ status: 'Scheduled', appointmentTime: '2026-12-08T10:00:00Z' }, now)).toBe('notMarked')
  })
})

describe('isMarkable and isMovable', () => {
  it('lets only started visits be marked and only future bookings be moved', () => {
    const past = { status: 'Scheduled' as const, appointmentTime: '2026-12-08T09:00:00Z' }
    const future = { status: 'Scheduled' as const, appointmentTime: '2026-12-08T11:00:00Z' }
    expect(isMarkable(past, now)).toBe(true)
    expect(isMarkable(future, now)).toBe(false)
    expect(isMovable(future, now)).toBe(true)
    expect(isMovable(past, now)).toBe(false)
    expect(isMarkable({ ...past, status: 'Cancelled' }, now)).toBe(false)
  })
})
