import { describe, expect, it } from 'vitest'
import { formatBreak, formatWorkingDays, weekdayName } from './format'

describe('formatWorkingDays', () => {
  it('shortens a run of three or more days', () => {
    expect(formatWorkingDays(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])).toBe('Mon–Fri')
  })

  it('lists days that are not a run, Monday first', () => {
    expect(formatWorkingDays(['Saturday', 'Monday', 'Wednesday'])).toBe('Mon, Wed, Sat')
  })

  it('lists two days in a row as two days', () => {
    expect(formatWorkingDays(['Tuesday', 'Monday'])).toBe('Mon, Tue')
  })

  it('names the days in Bulgarian', () => {
    expect(formatWorkingDays(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], 'bg-BG')).toBe('пн–пт')
  })
})

describe('weekdayName', () => {
  it('names a day short or long', () => {
    expect(weekdayName('Sunday')).toBe('Sun')
    expect(weekdayName('Wednesday', 'en-GB', 'long')).toBe('Wednesday')
    expect(weekdayName('Friday', 'bg-BG', 'long')).toBe('петък')
  })
})

describe('formatBreak', () => {
  it('writes the break with an en dash, or nothing without one', () => {
    expect(formatBreak({ breakStartMinute: 720, breakEndMinute: 780 })).toBe('12:00–13:00')
    expect(formatBreak({ breakStartMinute: null, breakEndMinute: null })).toBeNull()
  })
})
