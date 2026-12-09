import { clinicDate, clinicTimeZone, wallClock } from './clinicTime'
import { clockLabel } from './time'

const english = 'en-GB'

function inClinic(instant: Date | number, options: Intl.DateTimeFormatOptions, locale: string) {
  return new Date(instant).toLocaleDateString(locale, { ...options, timeZone: clinicTimeZone() })
}

function dateOnly(value: string) {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function capitalise(text: string, locale: string) {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
}

export function weekdayShort(day: Date | number, locale = english) {
  return inClinic(day, { weekday: 'short' }, locale)
}

export function weekdayLong(day: Date | number, locale = english) {
  return inClinic(day, { weekday: 'long' }, locale)
}

export function dayOfMonth(day: Date | number, locale = english) {
  return inClinic(day, { day: 'numeric' }, locale)
}

export function longDate(day: Date | number, locale = english) {
  return inClinic(day, { weekday: 'long', day: 'numeric', month: 'long' }, locale)
}

export function mediumDate(day: Date | number, locale = english) {
  return inClinic(day, { weekday: 'short', day: 'numeric', month: 'short' }, locale)
}

export function monthYear(day: Date | number, locale = english) {
  return inClinic(day, { month: 'long', year: 'numeric' }, locale)
}

export function monthShort(day: Date | number, locale = english) {
  if (locale.startsWith('en')) return inClinic(day, { month: 'short' }, locale)
  const long = inClinic(day, { month: 'long' }, locale)
  return long.length <= 4 ? long : `${long.slice(0, 3)}.`
}

export function shortDate(day: Date | number, locale = english) {
  return inClinic(day, { day: 'numeric', month: 'short' }, locale)
}

export function fullDate(day: Date | number, locale = english) {
  return inClinic(day, { day: 'numeric', month: 'long', year: 'numeric' }, locale)
}

export function timeOf(instant: Date | number) {
  const reading = wallClock(instant)
  return clockLabel(reading.getUTCHours() * 60 + reading.getUTCMinutes())
}

export function minutesOfDay(instant: Date | number) {
  const reading = wallClock(instant)
  return reading.getUTCHours() * 60 + reading.getUTCMinutes()
}

export function weekRangeLabel(from: Date, lastDay: Date, locale = english) {
  if (!locale.startsWith('en')) {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: clinicTimeZone(),
    }).formatRange(from, lastDay)
  }
  const start = wallClock(from)
  const end = wallClock(lastDay)
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear()
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth()
  const month = (reading: Date, style: 'long' | 'short') =>
    reading.toLocaleDateString(locale, { month: style, timeZone: 'UTC' })
  if (sameMonth) return `${start.getUTCDate()}–${end.getUTCDate()} ${month(end, 'long')} ${end.getUTCFullYear()}`
  if (sameYear) {
    return `${start.getUTCDate()} ${month(start, 'short')} – ${end.getUTCDate()} ${month(end, 'short')} ${end.getUTCFullYear()}`
  }
  return `${start.getUTCDate()} ${month(start, 'short')} ${start.getUTCFullYear()} – ${end.getUTCDate()} ${month(end, 'short')} ${end.getUTCFullYear()}`
}

export function dayOffset(day: Date | number, now: Date | number) {
  const target = dateOnly(clinicDate(day)).getTime()
  const today = dateOnly(clinicDate(now)).getTime()
  return Math.round((target - today) / 86_400_000)
}

export function relativeDay(day: Date | number, now: Date | number = Date.now(), locale = english) {
  const offset = dayOffset(day, now)
  if (Math.abs(offset) > 1) return null
  return capitalise(new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(offset, 'day'), locale)
}

export function dateOnlyLabel(value: string, style: 'short' | 'long' = 'short', locale = english) {
  return dateOnly(value).toLocaleDateString(locale, {
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function dateOnlyRange(first: string, last: string, locale = english) {
  const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return first === last ? format.format(dateOnly(first)) : format.formatRange(dateOnly(first), dateOnly(last))
}

export function dateOnlyShort(value: string, locale = english) {
  return dateOnly(value).toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

export function ageOn(dateOfBirth: string, on: string) {
  const [birthYear = 0, birthMonth = 1, birthDay = 1] = dateOfBirth.split('-').map(Number)
  const [year = 0, month = 1, day = 1] = on.split('-').map(Number)
  let age = year - birthYear
  if (month < birthMonth || (month === birthMonth && day < birthDay)) age--
  return Math.max(0, age)
}

export type DayPart = 'morning' | 'afternoon' | 'evening'

export function dayPart(now: Date | number = Date.now()): DayPart {
  const hour = wallClock(now).getUTCHours()
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 18) return 'afternoon'
  return 'evening'
}

export function zoneCity(zone: string = clinicTimeZone()) {
  const last = zone.split('/').pop() ?? zone
  return last.replace(/_/g, ' ')
}

export function addMinutes(time: string, minutes: number) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  const total = (hour * 60 + minute + minutes) % (24 * 60)
  return clockLabel(total)
}
