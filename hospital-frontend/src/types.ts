import type { AppointmentDto } from './api/client'

export type SlotStatus = 'available' | 'booked' | 'cancelled' | 'past' | 'empty' | 'loading' | 'off' | 'away' | 'break' | 'paused'

export type Slot = {
  day: Date
  time: string
  status: SlotStatus
  appointment?: AppointmentDto
  ghost?: AppointmentDto
}
