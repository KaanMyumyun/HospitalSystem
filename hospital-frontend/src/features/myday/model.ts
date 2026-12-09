import type { AppointmentDto } from '../../api/client'
import { keyOf } from '../../lib/calendar'

export type NextVisit = { appointment: AppointmentDto; started: boolean; minutes: number } | null

const graceMs = 10 * 60_000

export function visitsOn(appointments: readonly AppointmentDto[] | undefined, dateKey: string) {
  return (appointments ?? [])
    .filter((appointment) => keyOf(new Date(appointment.appointmentTime)) === dateKey)
    .sort((left, right) => left.appointmentTime.localeCompare(right.appointmentTime))
}

export function countsByDay(appointments: readonly AppointmentDto[] | undefined) {
  const counts = new Map<string, number>()
  for (const appointment of appointments ?? []) {
    if (appointment.status === 'Cancelled') continue
    const key = keyOf(new Date(appointment.appointmentTime))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

export function nextVisit(visits: readonly AppointmentDto[], now: number): NextVisit {
  const candidate = visits.find(
    (visit) => visit.status === 'Scheduled' && new Date(visit.appointmentTime).getTime() >= now - graceMs,
  )
  if (!candidate) return null
  const start = new Date(candidate.appointmentTime).getTime()
  return { appointment: candidate, started: start <= now, minutes: Math.round(Math.abs(start - now) / 60_000) }
}

export function nowLineIndex(visits: readonly AppointmentDto[], now: number) {
  const index = visits.findIndex((visit) => new Date(visit.appointmentTime).getTime() > now)
  return index === -1 ? visits.length : index
}

export function unmarkedBefore(visits: readonly AppointmentDto[], now: number) {
  return visits.filter((visit) => visit.status === 'Scheduled' && new Date(visit.appointmentTime).getTime() <= now - graceMs)
}
