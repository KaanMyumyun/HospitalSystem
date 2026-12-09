import { describe, expect, it } from 'vitest'
import {
  isSlotKey,
  validateDoctorsSearch,
  validatePatientsSearch,
  validateReceptionSearch,
  validateSignInSearch,
} from './search'

describe('validateReceptionSearch', () => {
  it('keeps good values and turns any date into its Monday', () => {
    expect(validateReceptionSearch({ view: 'day', doctor: 5, week: '2026-12-09', appt: '12', book: '2026-12-09T09:30' })).toEqual({
      view: 'day',
      doctor: 5,
      week: '2026-12-07',
      date: undefined,
      dept: undefined,
      appt: 12,
      book: '2026-12-09T09:30',
      patient: undefined,
      move: undefined,
    })
  })

  it('falls back to defaults instead of failing on bad values', () => {
    const search = validateReceptionSearch({ view: 'month', doctor: -3, week: '2026-02-30', book: 'soon', move: 1.5 })
    expect(search.view).toBeUndefined()
    expect(search.doctor).toBeUndefined()
    expect(search.week).toBeUndefined()
    expect(search.book).toBeUndefined()
    expect(search.move).toBeUndefined()
  })

  it('reads the old at= links as a week', () => {
    expect(validateReceptionSearch({ at: '2026-11-19' }).week).toBe('2026-11-16')
  })

  it('accepts a new booking without a slot', () => {
    expect(validateReceptionSearch({ book: 'new' }).book).toBe('new')
  })
})

describe('isSlotKey', () => {
  it('accepts a clinic date and time only', () => {
    expect(isSlotKey('2026-12-08T09:30')).toBe(true)
    expect(isSlotKey('2026-12-08T24:00')).toBe(false)
    expect(isSlotKey('2026-13-08T09:30')).toBe(false)
    expect(isSlotKey('2026-12-08 09:30')).toBe(false)
  })
})

describe('validatePatientsSearch', () => {
  it('keeps numeric searches as text', () => {
    expect(validatePatientsSearch({ q: 888123, page: '2' })).toEqual({ q: '888123', page: 2, patient: undefined })
  })

  it('drops an empty search', () => {
    expect(validatePatientsSearch({ q: '   ' }).q).toBeUndefined()
  })
})

describe('validateDoctorsSearch', () => {
  it('keeps the sheet tab only when it is known', () => {
    expect(validateDoctorsSearch({ doctor: '4', tab: 'time-off' })).toMatchObject({ doctor: 4, tab: 'time-off' })
    expect(validateDoctorsSearch({ tab: 'billing' }).tab).toBeUndefined()
  })
})

describe('validateSignInSearch', () => {
  it('only returns to paths inside the app', () => {
    expect(validateSignInSearch({ next: '/patients/4' }).next).toBe('/patients/4')
    expect(validateSignInSearch({ next: '//evil.example' }).next).toBeUndefined()
    expect(validateSignInSearch({ next: 'https://evil.example' }).next).toBeUndefined()
  })
})
