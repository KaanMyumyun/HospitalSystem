import type { AppointmentDto, DoctorDto, ScheduleDto } from '../../api/client'
import { addDays, dayOf, keyOf, mondayOf, weekKeys } from '../../lib/calendar'
import { atClinicTime } from '../../lib/clinicTime'
import { minutesOfDay } from '../../lib/dates'
import { buildSlotGrid, dayName, shownDaysBetween } from '../../lib/schedule'
import { scheduleWindow } from '../../lib/time'
import type { Slot } from '../../types'
import { visitStatus } from '../../lib/visit'

export function slotKeyOf(day: Date, time: string) {
  return `${keyOf(day)}T${time}`
}

export function slotKeyAt(instant: Date) {
  const minutes = minutesOfDay(instant)
  return `${keyOf(instant)}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function instantOfSlotKey(key: string) {
  const [date = '', time = '00:00'] = key.split('T')
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return atClinicTime(dayOf(date), hours * 60 + minutes)
}

export function mondayOfSlotKey(key: string) {
  return mondayOf(key.slice(0, 10))
}

export function weekDayKeys(schedule: ScheduleDto | undefined, appointments: AppointmentDto[] | undefined, monday: string) {
  const shown = shownDaysBetween(schedule, appointments ?? null, dayOf(monday), dayOf(addDays(monday, 7)))
  return weekKeys(monday).filter((key) => shown.includes(dayName(dayOf(key))))
}

const lastDoctorKey = 'hospital-frontend-last-doctor'
const lastDepartmentKey = 'hospital-frontend-last-department'

function readNumber(key: string) {
  try {
    const value = Number(sessionStorage.getItem(key))
    return Number.isInteger(value) && value > 0 ? value : undefined
  } catch {
    return undefined
  }
}

function writeNumber(key: string, value: number) {
  try {
    sessionStorage.setItem(key, String(value))
  } catch {
    return
  }
}

export const lastDoctor = () => readNumber(lastDoctorKey)
export const rememberDoctor = (doctorId: number) => writeNumber(lastDoctorKey, doctorId)
export const lastDepartment = () => readNumber(lastDepartmentKey)
export const rememberDepartment = (departmentId: number) => writeNumber(lastDepartmentKey, departmentId)

export function pickDoctor(doctors: DoctorDto[], schedules: ScheduleDto[], preferred: number | undefined) {
  const active = doctors.filter((doctor) => doctor.isActive)
  const scheduled = active.filter((doctor) => schedules.some((schedule) => schedule.doctorId === doctor.doctorId))
  return (
    doctors.find((doctor) => doctor.doctorId === preferred) ??
    scheduled[0] ??
    active[0] ??
    doctors[0]
  )
}

export type TodayHours =
  | { kind: 'working'; from: string; to: string }
  | { kind: 'off' }
  | { kind: 'away'; until: string }
  | { kind: 'none' }

export function hoursOn(schedule: ScheduleDto | undefined, dateKey: string): TodayHours {
  if (!schedule) return { kind: 'none' }
  const away = (schedule.timeOff ?? []).find((entry) => entry.firstDay <= dateKey && dateKey <= entry.lastDay)
  if (away) return { kind: 'away', until: away.lastDay }
  if (!schedule.workingDays.includes(dayName(dayOf(dateKey)))) return { kind: 'off' }
  const { startMinutes, endMinutes } = scheduleWindow(schedule)
  const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  return { kind: 'working', from: clock(startMinutes), to: clock(endMinutes) }
}

export function findAppointment(lists: (AppointmentDto[] | undefined)[], appointmentId: number | undefined) {
  if (appointmentId === undefined) return undefined
  for (const list of lists) {
    const found = list?.find((appointment) => appointment.appointmentId === appointmentId)
    if (found) return found
  }
  return undefined
}

export function weekStats(slots: Slot[][], now: number) {
  let open = 0
  let booked = 0
  let unmarked = 0
  for (const row of slots) {
    for (const slot of row) {
      if (slot.status === 'available') open++
      else if (slot.status === 'booked' && slot.appointment) {
        booked++
        if (visitStatus(slot.appointment, now) === 'notMarked') unmarked++
      }
    }
  }
  return { open, booked, unmarked }
}

export function daySlots(schedule: ScheduleDto | undefined, doctorId: number, appointments: AppointmentDto[] | null, dateKey: string, now: number) {
  if (!schedule) return []
  return buildSlotGrid(schedule, doctorId, appointments, [dayOf(dateKey)], now)
    .map((row) => row[0])
    .filter((slot): slot is Slot => Boolean(slot))
}

export function withoutBookings(slots: Slot[]) {
  return slots.map((slot): Slot => (slot.status === 'available' ? { day: slot.day, time: slot.time, status: 'paused' } : slot))
}
