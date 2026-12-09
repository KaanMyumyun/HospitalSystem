import { clinicDate, fromWallClock } from './clinicTime'
import { isDateInput } from './validation'

const dayMs = 86_400_000

function parts(key: string) {
  const [year = 1970, month = 1, day = 1] = key.split('-').map(Number)
  return { year, month, day }
}

function utcOf(key: string) {
  const { year, month, day } = parts(key)
  return Date.UTC(year, month - 1, day)
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && isDateInput(value)
}

export function todayKey(now: Date | number) {
  return clinicDate(now)
}

export function keyOf(instant: Date | number) {
  return clinicDate(instant)
}

export function dayOf(key: string) {
  return fromWallClock(utcOf(key))
}

export function addDays(key: string, days: number) {
  return new Date(utcOf(key) + days * dayMs).toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string) {
  return Math.round((utcOf(to) - utcOf(from)) / dayMs)
}

export function weekdayOf(key: string) {
  return new Date(utcOf(key)).getUTCDay()
}

export function mondayOf(key: string) {
  const weekday = weekdayOf(key)
  return addDays(key, weekday === 0 ? -6 : 1 - weekday)
}

export function weekKeys(monday: string, count = 7) {
  return Array.from({ length: count }, (_, index) => addDays(monday, index))
}
