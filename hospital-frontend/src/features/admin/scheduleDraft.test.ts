import { describe, expect, it } from 'vitest'
import type { ScheduleDto } from '../../api/client'
import { breakChoices, defaultDraft, draftOf, inputOf, sameDraft, withBreak } from './scheduleDraft'

const schedule: ScheduleDto = {
  scheduleId: 4,
  doctorId: 2,
  startTime: '2000-01-01T09:00:00Z',
  endTime: '2000-01-01T17:00:00Z',
  slotDurationMin: 20,
  workingDays: ['Friday', 'Monday', 'Wednesday'],
  breakStartMinute: 780,
  breakEndMinute: 820,
  timeOff: [],
}

describe('draftOf', () => {
  it('reads hours, days in week order and the break', () => {
    expect(draftOf(schedule)).toEqual({
      startHour: 9,
      endHour: 17,
      slotDurationMin: 20,
      workingDays: ['Monday', 'Wednesday', 'Friday'],
      breakStartMinute: 780,
      breakEndMinute: 820,
    })
  })

  it('starts a doctor without hours on weekday office hours', () => {
    expect(draftOf(undefined)).toBe(defaultDraft)
  })
})

describe('sameDraft and inputOf', () => {
  it('ignores the order of working days', () => {
    expect(sameDraft(draftOf(schedule), { ...draftOf(schedule), workingDays: ['Friday', 'Wednesday', 'Monday'] })).toBe(true)
    expect(sameDraft(draftOf(schedule), { ...draftOf(schedule), endHour: 18 })).toBe(false)
  })

  it('sends days in week order', () => {
    expect(inputOf({ ...defaultDraft, workingDays: ['Sunday', 'Monday'] }).workingDays).toEqual(['Monday', 'Sunday'])
  })
})

describe('breaks', () => {
  it('offers quarter hours inside the working day', () => {
    expect(breakChoices({ ...defaultDraft, startHour: 8, endHour: 9 })).toEqual([480, 495, 510, 525, 540])
  })

  it('adds a break of one slot in the middle of the day and removes it', () => {
    expect(withBreak({ ...defaultDraft, breakStartMinute: null, breakEndMinute: null }, true)).toMatchObject({ breakStartMinute: 720, breakEndMinute: 750 })
    expect(withBreak(defaultDraft, false)).toMatchObject({ breakStartMinute: null, breakEndMinute: null })
  })
})
