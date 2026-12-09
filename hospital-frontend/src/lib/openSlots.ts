import type { AppointmentDto, ScheduleDto } from '../api/client'
import { addDays, dayOf } from './calendar'
import { atClinicTime } from './clinicTime'
import { dayName, isAway, isInBreak } from './schedule'
import { scheduleWindow } from './time'

export type PartOfDay = 'any' | 'morning' | 'afternoon'

export type Opening = {
  doctorId: number
  start: Date
  dateKey: string
  minutes: number
}

const noon = 12 * 60

export function inPartOfDay(minutes: number, part: PartOfDay) {
  if (part === 'morning') return minutes < noon
  if (part === 'afternoon') return minutes >= noon
  return true
}

export function openingsFor(
  schedule: ScheduleDto,
  appointments: readonly AppointmentDto[],
  fromKey: string,
  days: number,
  now: number,
): Opening[] {
  const { startMinutes, endMinutes } = scheduleWindow(schedule)
  const duration = schedule.slotDurationMin || 30
  const taken = new Set(
    appointments
      .filter((appointment) => appointment.doctorId === schedule.doctorId && appointment.status !== 'Cancelled')
      .map((appointment) => Math.floor(new Date(appointment.appointmentTime).getTime() / 60_000)),
  )
  const openings: Opening[] = []
  for (let offset = 0; offset < days; offset++) {
    const dateKey = addDays(fromKey, offset)
    const day = dayOf(dateKey)
    if (!schedule.workingDays.includes(dayName(day)) || isAway(schedule, dateKey)) continue
    for (let minutes = startMinutes; minutes + duration <= endMinutes; minutes += duration) {
      if (isInBreak(schedule, minutes)) continue
      const start = atClinicTime(day, minutes)
      if (start.getTime() <= now || taken.has(Math.floor(start.getTime() / 60_000))) continue
      openings.push({ doctorId: schedule.doctorId, start, dateKey, minutes })
    }
  }
  return openings
}

export function mergeOpenings(lists: readonly Opening[][], part: PartOfDay) {
  return lists
    .flat()
    .filter((opening) => inPartOfDay(opening.minutes, part))
    .sort((left, right) => left.start.getTime() - right.start.getTime() || left.doctorId - right.doctorId)
}

export function groupByDay(openings: readonly Opening[]) {
  const groups: { dateKey: string; openings: Opening[] }[] = []
  for (const opening of openings) {
    const last = groups[groups.length - 1]
    if (last?.dateKey === opening.dateKey) last.openings.push(opening)
    else groups.push({ dateKey: opening.dateKey, openings: [opening] })
  }
  return groups
}
