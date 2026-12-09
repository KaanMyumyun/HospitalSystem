import type { AppointmentStatus } from '../api/client'

export type VisitStatus = 'booked' | 'notMarked' | 'seen' | 'noShow' | 'cancelled'

export function visitStatus(appointment: { status: AppointmentStatus; appointmentTime: string }, now: number): VisitStatus {
  if (appointment.status === 'Cancelled') return 'cancelled'
  if (appointment.status === 'Completed') return 'seen'
  if (appointment.status === 'NoShow') return 'noShow'
  return new Date(appointment.appointmentTime).getTime() <= now ? 'notMarked' : 'booked'
}

export function isMarkable(appointment: { status: AppointmentStatus; appointmentTime: string }, now: number) {
  return appointment.status !== 'Cancelled' && new Date(appointment.appointmentTime).getTime() <= now
}

export function isMovable(appointment: { status: AppointmentStatus; appointmentTime: string }, now: number) {
  return appointment.status === 'Scheduled' && new Date(appointment.appointmentTime).getTime() > now
}
