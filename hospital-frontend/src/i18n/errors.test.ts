import { describe, expect, it } from 'vitest'
import {
  ApiError,
  ForbiddenError,
  NetworkError,
  RequestTimeoutError,
  ServiceBusyError,
  SessionExpiredError,
  TooManyRequestsError,
} from '../api/client'
import { bg } from './bg'
import { en } from './en'
import { describeError, translateServerText } from './errors'
import { createFormatters } from './format'
import type { I18n } from './useI18n'

const english: I18n = { lang: 'en', locale: 'en-GB', t: en, fmt: createFormatters('en-GB'), setLanguage: () => {} }
const bulgarian: I18n = { lang: 'bg', locale: 'bg-BG', t: bg, fmt: createFormatters('bg-BG'), setLanguage: () => {} }

describe('describeError', () => {
  it('words failures by their kind before looking at the server text', () => {
    expect(describeError(new NetworkError('x'), english)).toBe(en.errors.unreachable)
    expect(describeError(new RequestTimeoutError('x'), english)).toBe(en.errors.timeout)
    expect(describeError(new SessionExpiredError('x'), english)).toBe(en.errors.sessionExpired)
    expect(describeError(new ForbiddenError('x', true), english)).toBe(en.errors.demoForbidden)
    expect(describeError(new ForbiddenError('x', false), english)).toBe(en.errors.forbidden)
    expect(describeError(new TooManyRequestsError('x', 12), bulgarian)).toBe(bg.errors.tooMany(12))
    expect(describeError(new TooManyRequestsError('x', null), english)).toBe(en.errors.tooMany(5))
    expect(describeError(new ServiceBusyError('x', 503, null), english)).toBe(en.errors.busy)
    expect(describeError(new ApiError('Stack trace here', 500), english)).toBe(en.errors.server)
    expect(describeError('not an error', english)).toBe(en.errors.unknown)
  })

  it('shows the server text in English and its translation in Bulgarian', () => {
    const slotTaken = new ApiError('Doctor already booked for that time slot', 409)
    expect(describeError(slotTaken, english)).toBe('Doctor already booked for that time slot')
    expect(describeError(slotTaken, bulgarian)).toBe('Този час при лекаря вече е зает.')
  })
})

describe('translateServerText', () => {
  it('matches known texts with or without a closing full stop', () => {
    expect(translateServerText('Patient not found.', bulgarian)).toBe('Пациентът не е намерен.')
    expect(translateServerText('  Invalid credentials ', bulgarian)).toBe('Грешно потребителско име или парола.')
  })

  it('rewords the few terse English texts and leaves the rest as the server wrote them', () => {
    expect(translateServerText('Invalid credentials', english)).toBe('Wrong username or password.')
    expect(translateServerText('Account awaiting approval', english)).toBe(
      'This account is waiting for an administrator to give it a role. Ask them, then sign in again.',
    )
    expect(translateServerText('Doctor already booked for that time slot', english)).toBe('Doctor already booked for that time slot')
  })

  it('fills in the numbers and dates of texts that carry them', () => {
    expect(translateServerText('Too many wrong passwords. Try again in 1 minute', bulgarian)).toBe(
      'Твърде много грешни пароли. Опитайте отново след 1 минута.',
    )
    expect(translateServerText('Too many wrong passwords. Try again in 15 minutes', bulgarian)).toBe(
      'Твърде много грешни пароли. Опитайте отново след 15 минути.',
    )
    expect(translateServerText("Appointment time falls in the doctor's break, 12:00-12:30", bulgarian)).toBe(
      'Часът попада в почивката на лекаря, 12:00–12:30.',
    )
    expect(translateServerText('The doctor does not work on Wednesdays', bulgarian)).toBe('Лекарят не работи в сряда.')
    expect(translateServerText('The doctor does not work on Tuesdays', bulgarian)).toBe('Лекарят не работи във вторник.')
    expect(translateServerText('The appointment is already marked no-show', bulgarian)).toBe('Часът вече е отбелязан като „Неявил се“.')
  })

  it('quotes a text it does not know, so nothing is lost', () => {
    expect(translateServerText('Something brand new', bulgarian)).toBe(bg.errors.serverSaid('Something brand new'))
    expect(translateServerText('Something brand new', english)).toBe('Something brand new')
  })
})
