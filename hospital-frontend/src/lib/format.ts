import type { DayOfWeek, ScheduleDto } from '../api/client'
import { clockLabel, scheduleWindow } from './time'

const mondayFirst: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function formatBreak(schedule: Pick<ScheduleDto, 'breakStartMinute' | 'breakEndMinute'>) {
  return schedule.breakStartMinute != null && schedule.breakEndMinute != null
    ? `${clockLabel(schedule.breakStartMinute)}–${clockLabel(schedule.breakEndMinute)}`
    : null
}

export function formatHourRange(schedule: ScheduleDto) {
  const { startMinutes, endMinutes } = scheduleWindow(schedule)
  return `${clockLabel(startMinutes)}–${clockLabel(endMinutes)}`
}

export function weekdayName(day: DayOfWeek, locale = 'en-GB', style: 'short' | 'long' = 'short') {
  const index = mondayFirst.indexOf(day)
  return new Date(Date.UTC(2024, 0, 1 + index)).toLocaleDateString(locale, { weekday: style, timeZone: 'UTC' })
}

export function formatWorkingDays(days: DayOfWeek[], locale = 'en-GB') {
  const indexes = days.map((day) => mondayFirst.indexOf(day)).sort((left, right) => left - right)
  const short = (index: number) => weekdayName(mondayFirst[index] ?? 'Monday', locale)
  const consecutive = indexes.every((index, position) => position === 0 || index === (indexes[position - 1] ?? -2) + 1)
  if (indexes.length > 2 && consecutive) return `${short(indexes[0]!)}–${short(indexes[indexes.length - 1]!)}`
  return indexes.map(short).join(', ')
}
