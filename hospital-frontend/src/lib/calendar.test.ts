import { afterEach, describe, expect, it } from 'vitest'
import { setClinicTimeZone } from './clinicTime'
import { addDays, dayOf, daysBetween, isDateKey, mondayOf, todayKey, weekKeys, weekdayOf } from './calendar'

afterEach(() => setClinicTimeZone('UTC'))

describe('calendar keys', () => {
  it('accepts only real dates', () => {
    expect(isDateKey('2026-12-07')).toBe(true)
    expect(isDateKey('2026-02-30')).toBe(false)
    expect(isDateKey(20261207)).toBe(false)
  })

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-12-28', '2027-01-04')).toBe(7)
  })

  it('finds the Monday of any day, Sunday included', () => {
    expect(mondayOf('2026-12-07')).toBe('2026-12-07')
    expect(mondayOf('2026-12-13')).toBe('2026-12-07')
    expect(mondayOf('2026-12-10')).toBe('2026-12-07')
    expect(weekdayOf('2026-12-13')).toBe(0)
    expect(weekKeys('2026-12-07', 3)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09'])
  })

  it('turns a key into clinic midnight, and an instant into the clinic date', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(dayOf('2026-12-07').toISOString()).toBe('2026-12-06T22:00:00.000Z')
    expect(dayOf('2026-07-01').toISOString()).toBe('2026-06-30T21:00:00.000Z')
    expect(todayKey(new Date('2026-12-06T22:30:00Z'))).toBe('2026-12-07')
  })
})
