import { useQueries, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { loadAppointmentHistory, loadAppointments, loadMyAppointments, type AppointmentDto } from '../api/client'
import { addDays, dayOf, mondayOf } from '../lib/calendar'
import { budget } from './budget'
import { useCan } from './can'
import { keys } from './keys'

const pollMs = 60_000

export function weekBounds(monday: string) {
  return { from: dayOf(monday), to: dayOf(addDays(monday, 7)) }
}

export function weekQuery(doctorId: number, monday: string) {
  const { from, to } = weekBounds(monday)
  return {
    queryKey: keys.week(doctorId, monday),
    queryFn: ({ signal }: { signal: AbortSignal }) => budget.run(() => loadAppointments(doctorId, from, to, signal), signal),
  }
}

export function useWeekAppointments(doctorId: number | undefined, monday: string, poll = true) {
  const can = useCan()
  return useQuery({
    ...weekQuery(doctorId ?? 0, monday),
    enabled: doctorId !== undefined && can.readAppointments,
    refetchInterval: poll ? pollMs : false,
  })
}

function seedWeeks(client: QueryClient, doctorId: number, from: string, days: number, appointments: AppointmentDto[]) {
  for (let offset = 0; offset + 7 <= days; offset += 7) {
    const monday = addDays(from, offset)
    const { from: start, to: end } = weekBounds(monday)
    const inWeek = appointments.filter((appointment) => {
      const time = new Date(appointment.appointmentTime).getTime()
      return time >= start.getTime() && time < end.getTime()
    })
    const key = keys.week(doctorId, monday)
    const existing = client.getQueryState(key)
    if (!existing?.dataUpdatedAt || existing.dataUpdatedAt < Date.now() - 5_000) client.setQueryData(key, inWeek)
  }
}

export function windowQuery(client: QueryClient, doctorId: number, from: string, days: number) {
  return {
    queryKey: keys.window(doctorId, from, days),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const appointments = await budget.run(
        () => loadAppointments(doctorId, dayOf(from), dayOf(addDays(from, days)), signal),
        signal,
      )
      if (from === mondayOf(from)) seedWeeks(client, doctorId, from, days, appointments)
      return appointments
    },
    staleTime: 60_000,
  }
}

export function useAppointmentWindows(doctorIds: readonly number[], from: string, days: number, enabled = true) {
  const client = useQueryClient()
  const can = useCan()
  return useQueries({
    queries: doctorIds.map((doctorId) => ({
      ...windowQuery(client, doctorId, from, days),
      enabled: enabled && can.readAppointments,
    })),
  })
}

export function useMyWeek(monday: string) {
  const can = useCan()
  const { from, to } = weekBounds(monday)
  return useQuery({
    queryKey: keys.mine(monday),
    queryFn: ({ signal }) => budget.run(() => loadMyAppointments(from, to, signal), signal),
    enabled: can.readMine,
    refetchInterval: pollMs,
  })
}

export function useHistory(appointmentId: number | undefined) {
  const can = useCan()
  return useQuery({
    queryKey: keys.history(appointmentId ?? 0),
    queryFn: ({ signal }) => budget.run(() => loadAppointmentHistory(appointmentId ?? 0, signal), signal),
    enabled: appointmentId !== undefined && can.readHistory,
  })
}
