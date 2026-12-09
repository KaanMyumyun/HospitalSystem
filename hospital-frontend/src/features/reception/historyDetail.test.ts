import { describe, expect, it } from 'vitest'
import { bg } from '../../i18n/bg'
import { en } from '../../i18n/en'
import { createFormatters } from '../../i18n/format'
import { setClinicTimeZone } from '../../lib/clinicTime'
import { historyDetail } from './historyDetail'

setClinicTimeZone('Europe/Sofia')
const english = createFormatters('en-GB')

describe('historyDetail', () => {
  it('drops the creation note, which only names an internal id', () => {
    expect(historyDetail({ action: 'CreateAppointment', details: 'Created appointment for doctor 12' }, en, english)).toEqual([])
  })

  it('writes moves as dates and doctor names', () => {
    expect(historyDetail({ action: 'MoveAppointment', details: 'Moved appointment 51 from 2026-12-22 11:00 to 2026-12-14 10:00' }, en, english)).toEqual([
      'From Tue 22 Dec, 11:00 to Mon 14 Dec, 10:00',
    ])
    expect(
      historyDetail({ action: 'MoveAppointment', details: 'Moved appointment 51 from 2026-12-22 11:00 to 2026-12-14 10:00, from maria.ivanova to georgi.petrov' }, en, english),
    ).toEqual(['From Tue 22 Dec, 11:00 to Mon 14 Dec, 10:00', 'Doctor: Maria Ivanova → Georgi Petrov'])
  })

  it('keeps only the reason of a cancellation', () => {
    expect(historyDetail({ action: 'CancelAppointment', details: 'Cancelled appointment 73. Reason: Patient is unwell' }, en, english)).toEqual(['Reason: Patient is unwell'])
    expect(
      historyDetail({ action: 'CancelAppointment', details: 'Cancelled appointment 73 (department Cardiology deactivated). Reason: Department is closing' }, en, english),
    ).toEqual(['Reason: Department is closing'])
  })

  it('names the status a visit was marked with, and what it was before a correction', () => {
    expect(historyDetail({ action: 'ChangeAppointmentStatus', details: 'Appointment 75 marked completed (was scheduled)' }, en, english)).toEqual(['Seen'])
    expect(historyDetail({ action: 'ChangeAppointmentStatus', details: 'Appointment 75 marked no-show (was completed)' }, bg, createFormatters('bg-BG'))).toEqual([
      'Прегледан → Неявил се',
    ])
  })

  it('shows anything it does not recognise as the server wrote it', () => {
    expect(historyDetail({ action: 'CancelAppointment', details: 'Something new' }, en, english)).toEqual(['Something new'])
    expect(historyDetail({ action: 'MoveAppointment', details: null }, en, english)).toEqual([])
  })
})
