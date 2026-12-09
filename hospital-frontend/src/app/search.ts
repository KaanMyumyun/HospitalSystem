import { isDateKey, mondayOf } from '../lib/calendar'

function positiveInt(value: unknown) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isInteger(number) && number > 0 && number < 2 ** 31 ? number : undefined
}

function dateKey(value: unknown) {
  return isDateKey(value) ? value : undefined
}

function text(value: unknown, max = 100) {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (typeof value !== 'string') return undefined
  const trimmed = value.slice(0, max)
  return trimmed.trim() === '' ? undefined : trimmed
}

function oneOf<T extends string>(value: unknown, options: readonly T[]) {
  return typeof value === 'string' && (options as readonly string[]).includes(value) ? (value as T) : undefined
}

export function isSlotKey(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  return Boolean(match && isDateKey(match[1]))
}

export type ReceptionView = 'week' | 'day'

export type ReceptionSearch = {
  view?: ReceptionView
  doctor?: number
  week?: string
  date?: string
  dept?: number
  appt?: number
  book?: string
  patient?: number
  move?: number
}

export function validateReceptionSearch(raw: Record<string, unknown>): ReceptionSearch {
  const week = dateKey(raw.week) ?? dateKey(raw.at)
  const book = raw.book === 'new' ? 'new' : isSlotKey(raw.book) ? raw.book : undefined
  return {
    view: oneOf(raw.view, ['week', 'day'] as const),
    doctor: positiveInt(raw.doctor),
    week: week ? mondayOf(week) : undefined,
    date: dateKey(raw.date),
    dept: positiveInt(raw.dept),
    appt: positiveInt(raw.appt),
    book,
    patient: positiveInt(raw.patient),
    move: positiveInt(raw.move),
  }
}

export type PatientsSearch = { q?: string; page?: number; patient?: number }

export function validatePatientsSearch(raw: Record<string, unknown>): PatientsSearch {
  return { q: text(raw.q, 50), page: positiveInt(raw.page), patient: positiveInt(raw.patient) }
}

export type MyDaySearch = { date?: string }

export function validateMyDaySearch(raw: Record<string, unknown>): MyDaySearch {
  return { date: dateKey(raw.date) }
}

export type SignInSearch = { next?: string; reason?: 'expired' | 'signed-out' }

export function validateSignInSearch(raw: Record<string, unknown>): SignInSearch {
  const next = typeof raw.next === 'string' && raw.next.startsWith('/') && !raw.next.startsWith('//') ? raw.next.slice(0, 500) : undefined
  return { next, reason: oneOf(raw.reason, ['expired', 'signed-out'] as const) }
}

export type DepartmentsSearch = { q?: string; department?: number }

export function validateDepartmentsSearch(raw: Record<string, unknown>): DepartmentsSearch {
  return { q: text(raw.q, 50), department: positiveInt(raw.department) }
}

export type DoctorTab = 'details' | 'hours' | 'time-off'

export type DoctorsSearch = { view?: 'list' | 'hours'; q?: string; dept?: number; doctor?: number; tab?: DoctorTab }

export function validateDoctorsSearch(raw: Record<string, unknown>): DoctorsSearch {
  return {
    view: oneOf(raw.view, ['list', 'hours'] as const),
    q: text(raw.q, 50),
    dept: positiveInt(raw.dept),
    doctor: positiveInt(raw.doctor),
    tab: oneOf(raw.tab, ['details', 'hours', 'time-off'] as const),
  }
}

export type WizardStep = 'account' | 'department' | 'hours' | 'done'

export type NewDoctorSearch = { step?: WizardStep }

export function validateNewDoctorSearch(raw: Record<string, unknown>): NewDoctorSearch {
  return { step: oneOf(raw.step, ['account', 'department', 'hours', 'done'] as const) }
}

export type ListSearch = { q?: string; page?: number }

export type StaffSearch = ListSearch & { user?: number }

export function validateStaffSearch(raw: Record<string, unknown>): StaffSearch {
  return { q: text(raw.q, 50), page: positiveInt(raw.page), user: positiveInt(raw.user) }
}

export function validateListSearch(raw: Record<string, unknown>): ListSearch {
  return { q: text(raw.q, 50), page: positiveInt(raw.page) }
}
