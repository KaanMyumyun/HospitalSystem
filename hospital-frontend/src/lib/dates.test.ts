import { afterEach, describe, expect, it } from 'vitest'
import { setClinicTimeZone } from './clinicTime'
import {
  dateOnlyRange,
  monthShort,
  monthYear,
  addMinutes,
  ageOn,
  dateOnlyLabel,
  dayOffset,
  dayPart,
  longDate,
  mediumDate,
  relativeDay,
  timeOf,
  weekRangeLabel,
  zoneCity,
} from './dates'

afterEach(() => setClinicTimeZone('UTC'))

describe('weekRangeLabel', () => {
  it('names the month once inside one month', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(weekRangeLabel(new Date('2026-11-08T22:00:00Z'), new Date('2026-11-14T22:00:00Z'))).toBe('9–15 November 2026')
  })

  it('shortens both months across a month end', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(weekRangeLabel(new Date('2026-11-29T22:00:00Z'), new Date('2026-12-05T22:00:00Z'))).toBe('30 Nov – 6 Dec 2026')
  })

  it('gives both years across a year end', () => {
    setClinicTimeZone('UTC')
    expect(weekRangeLabel(new Date('2026-12-28T00:00:00Z'), new Date('2027-01-03T00:00:00Z'))).toBe(
      '28 Dec 2026 – 3 Jan 2027',
    )
  })
})

describe('clinic readings', () => {
  it('reads times on the clinic clock', () => {
    setClinicTimeZone('Asia/Tokyo')
    expect(timeOf(new Date('2026-11-09T00:30:00Z'))).toBe('09:30')
  })

  it('names today, tomorrow and yesterday on the clinic calendar', () => {
    setClinicTimeZone('Europe/Sofia')
    const now = new Date('2026-11-08T21:30:00Z')
    expect(relativeDay(new Date('2026-11-08T23:00:00Z'), now)).toBe('Tomorrow')
    expect(relativeDay(new Date('2026-11-08T10:00:00Z'), now)).toBe('Today')
    expect(relativeDay(new Date('2026-11-07T10:00:00Z'), now)).toBe('Yesterday')
    expect(relativeDay(new Date('2026-11-12T10:00:00Z'), now)).toBeNull()
  })

  it('names the part of the day by the clinic hour', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(dayPart(new Date('2026-11-09T06:00:00Z'))).toBe('morning')
    expect(dayPart(new Date('2026-11-09T12:00:00Z'))).toBe('afternoon')
    expect(dayPart(new Date('2026-11-09T20:00:00Z'))).toBe('evening')
  })

  it('counts whole clinic days between two instants', () => {
    setClinicTimeZone('Europe/Sofia')
    const now = new Date('2026-11-08T21:30:00Z')
    expect(dayOffset(new Date('2026-11-08T23:00:00Z'), now)).toBe(1)
    expect(dayOffset(new Date('2026-11-12T10:00:00Z'), now)).toBe(4)
    expect(dayOffset(new Date('2026-11-07T10:00:00Z'), now)).toBe(-1)
  })
})

describe('dates without a time', () => {
  it('formats a birth date without shifting it', () => {
    setClinicTimeZone('Pacific/Kiritimati')
    expect(dateOnlyLabel('1987-03-14')).toBe('14 Mar 1987')
  })

  it('counts age in whole years', () => {
    expect(ageOn('1987-03-14', '2026-03-13')).toBe(38)
    expect(ageOn('1987-03-14', '2026-03-14')).toBe(39)
    expect(ageOn('2026-05-01', '2026-03-01')).toBe(0)
  })

  it('adds minutes to a clock reading', () => {
    expect(addMinutes('09:40', 30)).toBe('10:10')
    expect(addMinutes('23:45', 30)).toBe('00:15')
  })

  it('takes the city from a zone name', () => {
    expect(zoneCity('America/New_York')).toBe('New York')
  })
})

describe('Bulgarian', () => {
  it('writes dates the Bulgarian way', () => {
    setClinicTimeZone('Europe/Sofia')
    const monday = new Date('2026-12-07T10:00:00Z')
    expect(longDate(monday, 'bg-BG')).toBe('понеделник, 7 декември')
    expect(mediumDate(monday, 'bg-BG')).toBe('пн, 7.12')
    expect(dateOnlyLabel('1987-03-14', 'long', 'bg-BG')).toBe('14 март 1987 г.')
  })

  it('names today and tomorrow in Bulgarian, with a capital', () => {
    setClinicTimeZone('Europe/Sofia')
    const now = new Date('2026-12-07T08:00:00Z')
    expect(relativeDay(new Date('2026-12-07T15:00:00Z'), now, 'bg-BG')).toBe('Днес')
    expect(relativeDay(new Date('2026-12-08T15:00:00Z'), now, 'bg-BG')).toBe('Утре')
  })

  it('names a week range with the Bulgarian year mark', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(weekRangeLabel(new Date('2026-11-08T22:00:00Z'), new Date('2026-11-14T22:00:00Z'), 'bg-BG')).toBe(
      '9 – 15 ноември 2026\u202fг.',
    )
  })
})

describe('monthShort', () => {
  it('uses Intl short months in English and standard abbreviations in Bulgarian', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(monthShort(new Date('2026-12-08T09:30:00Z'))).toBe('Dec')
    expect(monthShort(new Date('2026-09-08T09:30:00Z'), 'bg-BG')).toBe('сеп.')
    expect(monthShort(new Date('2026-03-08T09:30:00Z'), 'bg-BG')).toBe('март')
    expect(monthShort(new Date('2026-05-08T09:30:00Z'), 'bg-BG')).toBe('май')
  })
})

describe('monthYear', () => {
  it('names the month and year in clinic time', () => {
    setClinicTimeZone('Europe/Sofia')
    expect(monthYear(new Date('2026-11-30T22:30:00Z'))).toBe('December 2026')
    expect(monthYear(new Date('2026-12-08T09:30:00Z'), 'bg-BG')).toBe('декември 2026 г.')
  })
})

describe('dateOnlyRange', () => {
  it('collapses shared months and years', () => {
    expect(dateOnlyRange('2027-01-12', '2027-01-16')).toBe('12\u2009–\u200916 Jan 2027')
    expect(dateOnlyRange('2027-01-12', '2027-01-12')).toBe('12 Jan 2027')
    expect(dateOnlyRange('2026-12-30', '2027-01-02')).toBe('30 Dec 2026\u2009–\u20092 Jan 2027')
  })
})
