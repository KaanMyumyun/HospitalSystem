import type { DayOfWeek } from '../api/client'
import { slotsPerDay } from './scheduleMath'

export type ScheduleDraft = {
  startHour: number
  endHour: number
  slotDurationMin: number
  workingDays: readonly DayOfWeek[]
  breakStartMinute: number | null
  breakEndMinute: number | null
}

export type ScheduleProblem =
  | 'hoursOrder'
  | 'slotRange'
  | 'slotDivides'
  | 'noDays'
  | 'breakOrder'
  | 'breakInside'
  | 'breakWholeDay'

export type ScheduleProblems = Partial<Record<'hours' | 'slot' | 'days' | 'break', ScheduleProblem>>

export const slotLengths = [10, 15, 20, 30, 45, 60]

export function scheduleProblems(draft: ScheduleDraft): ScheduleProblems {
  const problems: ScheduleProblems = {}
  const start = draft.startHour * 60
  const end = draft.endHour * 60
  if (draft.startHour >= draft.endHour) problems.hours = 'hoursOrder'
  if (draft.slotDurationMin < 5 || draft.slotDurationMin > 120) problems.slot = 'slotRange'
  else if (end > start && (end - start) % draft.slotDurationMin !== 0) problems.slot = 'slotDivides'
  if (draft.workingDays.length === 0) problems.days = 'noDays'
  const { breakStartMinute: from, breakEndMinute: to } = draft
  if (from !== null && to !== null) {
    if (from >= to) problems.break = 'breakOrder'
    else if (from < start || to > end) problems.break = 'breakInside'
    else if (from === start && to === end) problems.break = 'breakWholeDay'
  }
  return problems
}

export function slotsInDay(draft: ScheduleDraft) {
  const problems = scheduleProblems(draft)
  if (problems.hours || problems.slot) return 0
  return slotsPerDay(draft.startHour * 60, draft.endHour * 60, draft.slotDurationMin, draft.breakStartMinute, draft.breakEndMinute)
}
