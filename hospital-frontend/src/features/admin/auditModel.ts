import type { AuditLogEntryDto } from '../../api/client'
import { keyOf } from '../../lib/calendar'

export type AuditLink =
  | { kind: 'doctor'; doctorId: number; tab?: 'hours' }
  | { kind: 'department'; departmentId: number }
  | { kind: 'user'; userName: string }

export function userNameIn(details: string) {
  const match = /\b[Uu]ser ([A-Za-z][A-Za-z0-9_.-]{2,39})/.exec(details)
  return match?.[1]?.replace(/\.+$/, '') ?? null
}

export function auditLink(entry: AuditLogEntryDto, doctorOfSchedule: (scheduleId: number) => number | undefined): AuditLink | null {
  if (entry.entityId <= 0) return null
  switch (entry.entityType) {
    case 'Doctor':
      return { kind: 'doctor', doctorId: entry.entityId }
    case 'Department':
      return { kind: 'department', departmentId: entry.entityId }
    case 'Calendar': {
      const doctorId = doctorOfSchedule(entry.entityId)
      return doctorId === undefined ? null : { kind: 'doctor', doctorId, tab: 'hours' }
    }
    case 'User': {
      const userName = userNameIn(entry.details)
      return userName ? { kind: 'user', userName } : null
    }
    default:
      return null
  }
}

export function auditTone(action: string): 'security' | 'normal' {
  return /Failed|Locked/.test(action) ? 'security' : 'normal'
}

export function groupByDay(entries: readonly AuditLogEntryDto[]) {
  const groups: { day: string; entries: AuditLogEntryDto[] }[] = []
  for (const entry of entries) {
    const day = keyOf(new Date(entry.createdAt))
    const last = groups.at(-1)
    if (last?.day === day) last.entries.push(entry)
    else groups.push({ day, entries: [entry] })
  }
  return groups
}
