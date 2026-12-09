import { describe, expect, it } from 'vitest'
import { bg } from '../../i18n/bg'
import { en } from '../../i18n/en'
import { createFormatters } from '../../i18n/format'
import { setClinicTimeZone } from '../../lib/clinicTime'
import { auditDetail, type AuditNames } from './auditDetail'

setClinicTimeZone('Europe/Sofia')
const english = createFormatters('en-GB')
const bulgarian = createFormatters('bg-BG')
const names: AuditNames = {
  doctor: (id) => (id === 3 ? 'Maria Ivanova' : undefined),
  department: (id) => ({ 1: 'Cardiology', 2: 'Neurology' })[id],
}

const say = (action: string, details: string | null) => auditDetail({ action, details }, en, english, names)

describe('auditDetail', () => {
  it('names doctors and departments instead of their ids', () => {
    expect(say('CreateAppointment', 'Created appointment for doctor 3')).toBe('With Maria Ivanova')
    expect(say('CreateSchedule', 'Created schedule for doctor 9')).toBe('For doctor #9')
    expect(say('ChangeDoctorDepartment', 'Doctor 3 moved from department 1 to 2')).toBe('Maria Ivanova: Cardiology → Neurology')
    expect(say('CreateDoctor', 'User maria.ivanova made a doctor in department 1')).toBe('Maria Ivanova · Cardiology')
    expect(say('ChangeUserRole', 'User georgi.petrov role changed from Pending to Doctor, in department 2')).toBe(
      'Georgi Petrov: Waiting for a role → Doctor · Neurology',
    )
  })

  it('writes time off as a date range with its reason', () => {
    expect(say('AddTimeOff', 'Doctor 3 away from 2026-12-09 to 2026-12-10: Conference in Plovdiv')).toBe(`Maria Ivanova · ${english.dateOnlyRange('2026-12-09', '2026-12-10')} · Conference in Plovdiv`)
    expect(say('RemoveTimeOff', 'Doctor 3 no longer away from 2026-12-09 to 2026-12-09')).toBe('Maria Ivanova · 9 Dec 2026')
  })

  it('keeps the cause and the reason of a cancellation', () => {
    expect(say('CancelAppointment', 'Cancelled appointment 7. Reason: Patient is unwell')).toBe('Reason: Patient is unwell')
    expect(say('CancelAppointment', 'Cancelled appointment 7 (department Cardiology deactivated). Reason: Department is closing')).toBe(
      'Cardiology closed · Reason: Department is closing',
    )
    expect(say('CancelAppointment', 'Cancelled appointment 7 (schedule change for doctor 3). Reason: Schedule changed')).toBe(
      'New working hours for Maria Ivanova · Reason: Schedule changed',
    )
  })

  it('lists each patient change', () => {
    expect(say('UpdatePatient', 'Patient 4: changed name from Ivan Petrov to Ivan Petrov-Dimitrov, date of birth from 1990-01-02 to 1991-01-02')).toBe(
      'Name: Ivan Petrov → Ivan Petrov-Dimitrov · Date of birth: 2 Jan 1990 → 2 Jan 1991',
    )
  })

  it('explains sign-in problems and hides what the action already says', () => {
    expect(say('SignInFailed', 'Failed sign-in with an unknown username')).toBe('Unknown username')
    expect(say('SignInFailed', 'Sign-in refused for user viktor.penev: account awaiting approval')).toBe('viktor.penev is still waiting for a role')
    expect(say('SignInLocked', 'User simona.ilieva locked for 15 minutes after 10 wrong passwords in a row')).toBe(
      'simona.ilieva locked for 15 min after 10 wrong passwords in a row',
    )
    expect(say('ResetPassword', 'Password reset for user simona.ilieva, which lifted the sign-in lock')).toBe('For Simona Ilieva · The sign-in lock was lifted')
    expect(say('ChangePassword', 'User maria.ivanova changed their password')).toBeNull()
    expect(say('CreateUser', 'Created user DemoAdmin')).toBe('Username: DemoAdmin')
  })

  it('reuses the booking history wording for moves and marks', () => {
    expect(say('ChangeAppointmentStatus', 'Appointment 532 marked completed (was scheduled)')).toBe('Seen')
    expect(say('MoveAppointment', 'Moved appointment 51 from 2026-12-22 11:00 to 2026-12-14 10:00')).toBe('From Tue 22 Dec, 11:00 to Mon 14 Dec, 10:00')
  })

  it('shows text it does not know exactly as the server wrote it', () => {
    expect(say('SomethingNew', 'A brand new detail')).toBe('A brand new detail')
    expect(say('CreateUser', 'Imported user from elsewhere')).toBe('Imported user from elsewhere')
    expect(say('CreateUser', null)).toBeNull()
  })

  it('speaks Bulgarian', () => {
    expect(auditDetail({ action: 'SignInFailed', details: 'Failed sign-in with an unknown username' }, bg, bulgarian, names)).toBe('Непознато потребителско име')
    expect(auditDetail({ action: 'ChangeAppointmentStatus', details: 'Appointment 1 marked no-show (was scheduled)' }, bg, bulgarian, names)).toBe(
      bg.status.noShow,
    )
    expect(auditDetail({ action: 'ChangeDepartmentStatus', details: 'Department Cardiology set to inactive' }, bg, bulgarian, names)).toBe(
      'Затворено отделение: Cardiology',
    )
  })
})
