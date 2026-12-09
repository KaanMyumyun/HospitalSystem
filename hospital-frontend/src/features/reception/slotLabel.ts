import type { Messages } from '../../i18n/en'
import type { Formatters } from '../../i18n/format'
import { visitStatus } from '../../lib/visit'
import type { Slot } from '../../types'

export function slotLabel(slot: Slot, t: Messages, fmt: Formatters, now: number, moving: boolean, note?: string | null) {
  const where = `${fmt.longDate(slot.day)}, ${slot.time}`
  switch (slot.status) {
    case 'available':
      return `${where}: ${moving ? t.slots.openMove : t.slots.open}`
    case 'booked':
      return slot.appointment
        ? `${where}: ${slot.appointment.patientName}, ${t.slots.status[visitStatus(slot.appointment, now)]}`
        : `${where}: ${t.slots.status.booked}`
    case 'cancelled':
      return `${where}: ${t.slots.status.cancelled}${slot.appointment ? `, ${slot.appointment.patientName}` : ''}`
    case 'break':
      return `${where}: ${t.slots.break}`
    case 'away':
      return `${where}: ${t.slots.away}${note ? `, ${note}` : ''}`
    case 'off':
      return `${where}: ${t.slots.off}`
    case 'paused':
      return `${where}: ${t.slots.paused}`
    case 'past':
      return `${where}: ${t.slots.past}`
    case 'loading':
      return `${where}: ${t.slots.loading}`
    default:
      return where
  }
}
