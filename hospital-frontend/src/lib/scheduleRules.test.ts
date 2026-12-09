import { describe, expect, it } from 'vitest'
import { scheduleProblems, slotsInDay, type ScheduleDraft } from './scheduleRules'

const day: ScheduleDraft = {
  startHour: 9,
  endHour: 17,
  slotDurationMin: 30,
  workingDays: ['Monday', 'Tuesday'],
  breakStartMinute: 12 * 60,
  breakEndMinute: 13 * 60,
}

describe('scheduleProblems', () => {
  it('accepts a sound working day', () => {
    expect(scheduleProblems(day)).toEqual({})
    expect(slotsInDay(day)).toBe(14)
  })

  it('checks the hours, the slot length and the days the way the API does', () => {
    expect(scheduleProblems({ ...day, startHour: 17, endHour: 9 }).hours).toBe('hoursOrder')
    expect(scheduleProblems({ ...day, slotDurationMin: 4 }).slot).toBe('slotRange')
    expect(scheduleProblems({ ...day, slotDurationMin: 45, breakStartMinute: null, breakEndMinute: null }).slot).toBe('slotDivides')
    expect(scheduleProblems({ ...day, workingDays: [] }).days).toBe('noDays')
  })

  it('keeps the break inside the day, in order, and shorter than the day', () => {
    expect(scheduleProblems({ ...day, breakStartMinute: 13 * 60, breakEndMinute: 12 * 60 }).break).toBe('breakOrder')
    expect(scheduleProblems({ ...day, breakStartMinute: 8 * 60, breakEndMinute: 10 * 60 }).break).toBe('breakInside')
    expect(scheduleProblems({ ...day, breakStartMinute: 9 * 60, breakEndMinute: 17 * 60 }).break).toBe('breakWholeDay')
  })

  it('counts no slots for a day it cannot use', () => {
    expect(slotsInDay({ ...day, startHour: 18 })).toBe(0)
  })
})
