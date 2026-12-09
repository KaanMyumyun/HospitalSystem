import { clinicTimeZone } from '../lib/clinicTime'
import {
  dateOnlyLabel,
  dateOnlyRange,
  dateOnlyShort,
  dayOfMonth,
  fullDate,
  longDate,
  mediumDate,
  monthShort,
  monthYear,
  relativeDay,
  shortDate,
  timeOf,
  weekdayLong,
  weekdayShort,
  weekRangeLabel,
} from '../lib/dates'
import { formatWorkingDays, weekdayName } from '../lib/format'
import type { DayOfWeek } from '../api/client'

export function createFormatters(locale: string) {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true })
  const numbers = new Intl.NumberFormat(locale)
  const list = new Intl.ListFormat(locale, { type: 'conjunction' })
  return {
    locale,
    time: (instant: Date | number) => timeOf(instant),
    weekdayShort: (day: Date | number) => weekdayShort(day, locale),
    weekdayLong: (day: Date | number) => weekdayLong(day, locale),
    dayOfMonth: (day: Date | number) => dayOfMonth(day, locale),
    longDate: (day: Date | number) => longDate(day, locale),
    mediumDate: (day: Date | number) => mediumDate(day, locale),
    shortDate: (day: Date | number) => shortDate(day, locale),
    monthShort: (day: Date | number) => monthShort(day, locale),
    monthYear: (day: Date | number) => monthYear(day, locale),
    fullDate: (day: Date | number) => fullDate(day, locale),
    relativeDay: (day: Date | number, now: number) => relativeDay(day, now, locale),
    weekRange: (from: Date, lastDay: Date) => weekRangeLabel(from, lastDay, locale),
    dateOnly: (value: string, style: 'short' | 'long' = 'short') => dateOnlyLabel(value, style, locale),
    dateOnlyShort: (value: string) => dateOnlyShort(value, locale),
    dateOnlyRange: (first: string, last: string) => dateOnlyRange(first, last, locale),
    weekday: (day: DayOfWeek, style: 'short' | 'long' = 'short') => weekdayName(day, locale, style),
    workingDays: (days: DayOfWeek[]) => formatWorkingDays(days, locale),
    number: (value: number) => numbers.format(value),
    list: (items: string[]) => list.format(items),
    compare: (left: string, right: string) => collator.compare(left, right),
    timeZone: () => clinicTimeZone(),
  }
}

export type Formatters = ReturnType<typeof createFormatters>
