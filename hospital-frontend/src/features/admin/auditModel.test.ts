import { describe, expect, it } from 'vitest'
import type { AuditLogEntryDto } from '../../api/client'
import { auditLink, auditTone, groupByDay, userNameIn } from './auditModel'

function entry(overrides: Partial<AuditLogEntryDto>): AuditLogEntryDto {
  return { id: 1, createdAt: '2026-12-08T09:00:00Z', action: 'CreateUser', entityType: 'User', entityId: 7, details: '', actor: 'admin', ...overrides }
}

describe('userNameIn', () => {
  it('reads the user name from the server wording', () => {
    expect(userNameIn('Created user maria.ivanova')).toBe('maria.ivanova')
    expect(userNameIn('User petrov role changed from Pending to Doctor')).toBe('petrov')
    expect(userNameIn('Failed sign-in for user front_desk: wrong password')).toBe('front_desk')
    expect(userNameIn('Password reset for user bob.')).toBe('bob')
    expect(userNameIn('Something else')).toBeNull()
  })
})

describe('auditLink', () => {
  const doctorOfSchedule = (scheduleId: number) => (scheduleId === 3 ? 12 : undefined)

  it('links doctors, departments, hours and users', () => {
    expect(auditLink(entry({ entityType: 'Doctor', entityId: 4 }), doctorOfSchedule)).toEqual({ kind: 'doctor', doctorId: 4 })
    expect(auditLink(entry({ entityType: 'Department', entityId: 2 }), doctorOfSchedule)).toEqual({ kind: 'department', departmentId: 2 })
    expect(auditLink(entry({ entityType: 'Calendar', entityId: 3 }), doctorOfSchedule)).toEqual({ kind: 'doctor', doctorId: 12, tab: 'hours' })
    expect(auditLink(entry({ details: 'Created user maria.ivanova' }), doctorOfSchedule)).toEqual({ kind: 'user', userName: 'maria.ivanova' })
  })

  it('does not link what an admin cannot open', () => {
    expect(auditLink(entry({ entityType: 'Appointment', entityId: 9 }), doctorOfSchedule)).toBeNull()
    expect(auditLink(entry({ entityType: 'Patient', entityId: 9 }), doctorOfSchedule)).toBeNull()
    expect(auditLink(entry({ entityType: 'Calendar', entityId: 8 }), doctorOfSchedule)).toBeNull()
    expect(auditLink(entry({ entityType: 'User', entityId: 0, details: 'Failed sign-in for unknown user ghost' }), doctorOfSchedule)).toBeNull()
  })
})

describe('auditTone and groupByDay', () => {
  it('marks security events', () => {
    expect(auditTone('SignInFailed')).toBe('security')
    expect(auditTone('SignInLocked')).toBe('security')
    expect(auditTone('ChangePasswordFailed')).toBe('security')
    expect(auditTone('CreateUser')).toBe('normal')
  })

  it('groups newest-first entries by clinic day', () => {
    const groups = groupByDay([
      entry({ id: 3, createdAt: '2026-12-08T10:00:00Z' }),
      entry({ id: 2, createdAt: '2026-12-08T08:00:00Z' }),
      entry({ id: 1, createdAt: '2026-12-07T18:00:00Z' }),
    ])
    expect(groups.map((group) => [group.day, group.entries.map((item) => item.id)])).toEqual([
      ['2026-12-08', [3, 2]],
      ['2026-12-07', [1]],
    ])
  })
})
