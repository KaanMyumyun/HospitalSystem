import type { ChangeScheduleInput, DayOfWeek, ScheduleDto } from '../../api/client'
import { weekOrder } from '../../lib/scheduleMath'
import type { ScheduleDraft } from '../../lib/scheduleRules'
import { scheduleWindow } from '../../lib/time'

export const defaultDraft: ScheduleDraft = {
  startHour: 8,
  endHour: 16,
  slotDurationMin: 30,
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  breakStartMinute: 12 * 60,
  breakEndMinute: 12 * 60 + 30,
}

export function draftOf(schedule: ScheduleDto | undefined): ScheduleDraft {
  if (!schedule) return defaultDraft
  const { startMinutes, endMinutes } = scheduleWindow(schedule)
  return {
    startHour: Math.floor(startMinutes / 60),
    endHour: Math.ceil(endMinutes / 60),
    slotDurationMin: schedule.slotDurationMin,
    workingDays: sortDays(schedule.workingDays),
    breakStartMinute: schedule.breakStartMinute,
    breakEndMinute: schedule.breakEndMinute,
  }
}

export function sortDays(days: readonly DayOfWeek[]) {
  return weekOrder.filter((day) => days.includes(day))
}

export function sameDraft(left: ScheduleDraft, right: ScheduleDraft) {
  return (
    left.startHour === right.startHour &&
    left.endHour === right.endHour &&
    left.slotDurationMin === right.slotDurationMin &&
    left.breakStartMinute === right.breakStartMinute &&
    left.breakEndMinute === right.breakEndMinute &&
    sortDays(left.workingDays).join() === sortDays(right.workingDays).join()
  )
}

export function inputOf(draft: ScheduleDraft): ChangeScheduleInput {
  return {
    startHour: draft.startHour,
    endHour: draft.endHour,
    slotDurationMin: draft.slotDurationMin,
    workingDays: sortDays(draft.workingDays),
    breakStartMinute: draft.breakStartMinute,
    breakEndMinute: draft.breakEndMinute,
  }
}

export function breakChoices(draft: ScheduleDraft, step = 15) {
  const choices: number[] = []
  for (let minute = draft.startHour * 60; minute <= draft.endHour * 60; minute += step) choices.push(minute)
  return choices
}

export function withBreak(draft: ScheduleDraft, on: boolean): ScheduleDraft {
  if (!on) return { ...draft, breakStartMinute: null, breakEndMinute: null }
  const middle = Math.floor((draft.startHour + draft.endHour) / 2) * 60
  const start = Math.max(draft.startHour * 60, Math.min(middle, draft.endHour * 60 - draft.slotDurationMin))
  return { ...draft, breakStartMinute: start, breakEndMinute: Math.min(start + draft.slotDurationMin, draft.endHour * 60) }
}
