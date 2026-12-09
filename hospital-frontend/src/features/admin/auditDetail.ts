import type { Messages } from '../../i18n/en'
import type { Formatters } from '../../i18n/format'
import { personName } from '../../lib/names'
import { historyDetail } from '../reception/historyDetail'

type Entry = { action: string; details: string | null }

export type AuditNames = {
  doctor: (id: number) => string | undefined
  department: (id: number) => string | undefined
}

const patientFields = '(name|phone number|date of birth)'
const patientChange = new RegExp(`${patientFields} from ([\\s\\S]+?) to ([\\s\\S]+?)(?=, ${patientFields} from |$)`, 'g')

function first(pattern: RegExp, text: string) {
  const found = pattern.exec(text)
  return found ? found.slice(1).map((part) => part ?? '') : null
}

export function auditDetail(entry: Entry, t: Messages, fmt: Formatters, names: AuditNames): string | null {
  const details = entry.details?.trim() ?? ''
  if (!details) return null
  const words = t.auditDetail
  const doctor = (id: string) => names.doctor(Number(id)) ?? words.doctorNumber(id)
  const department = (id: string) => names.department(Number(id)) ?? words.departmentNumber(id)
  const role = (key: string) => (t.roles as Record<string, string | undefined>)[key] ?? key
  const range = (from: string, to: string) => fmt.dateOnlyRange(from, to)
  const both = (...parts: string[]) => parts.filter(Boolean).join(' · ')
  let part: string[] | null

  switch (entry.action) {
    case 'CreateAppointment':
      if ((part = first(/^Created appointment for doctor (\d+)$/, details))) return words.withDoctor(doctor(part[0] ?? ''))
      break
    case 'MoveAppointment':
    case 'ChangeAppointmentStatus':
      return historyDetail(entry, t, fmt).join(' · ') || null
    case 'CancelAppointment': {
      part = first(/^Cancelled appointment \d+(?: \(([\s\S]+)\))?\. Reason: ([\s\S]+)$/, details)
      if (!part) break
      const [cause = '', reason = ''] = part
      return both(cancelCause(cause, words, doctor), t.patients.reason(reason.trim()))
    }
    case 'ChangePassword':
      if (/^User \S+ changed their password$/.test(details)) return null
      break
    case 'ChangePasswordFailed':
      if (/^User \S+ gave a wrong current password$/.test(details)) return words.wrongCurrent
      break
    case 'UpdatePatient': {
      part = first(/^Patient \d+: changed ([\s\S]+)$/, details)
      if (!part) break
      const changes = [...(part[0] ?? '').matchAll(patientChange)].map(([, field, from = '', to = '']) =>
        field === 'name' ? words.patientName(from, to) : field === 'phone number' ? words.patientPhone(from, to) : words.patientBirth(fmt.dateOnly(from), fmt.dateOnly(to)),
      )
      if (changes.length > 0) return changes.join(' · ')
      break
    }
    case 'CreateSchedule':
    case 'ChangeSchedule':
      if ((part = first(/^(?:Created|Updated) schedule for doctor (\d+)$/, details))) return words.forDoctor(doctor(part[0] ?? ''))
      break
    case 'AddTimeOff':
      if ((part = first(/^Doctor (\d+) away from (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})(?:: ([\s\S]+))?$/, details))) {
        const [id = '', from = '', to = '', reason = ''] = part
        return both(doctor(id), range(from, to), reason.trim())
      }
      break
    case 'RemoveTimeOff':
      if ((part = first(/^Doctor (\d+) no longer away from (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})$/, details))) {
        const [id = '', from = '', to = ''] = part
        return both(doctor(id), range(from, to))
      }
      break
    case 'ChangeUserRole':
      if ((part = first(/^User (\S+) role changed from (\w+) to (\w+)(?:, in department (\d+))?$/, details))) {
        const [name = '', from = '', to = '', inDepartment = ''] = part
        return both(words.roleChanged(personName(name), role(from), role(to)), inDepartment ? department(inDepartment) : '')
      }
      break
    case 'ChangeDoctorStatus':
      if ((part = first(/^Doctor (\S+) set to (active|inactive)$/, details))) {
        const [name = '', state = ''] = part
        return state === 'active' ? words.doctorActive(personName(name)) : words.doctorInactive(personName(name))
      }
      break
    case 'ResetPassword':
      if ((part = first(/^Password reset for user (\S+?)(, which lifted the sign-in lock)?$/, details))) {
        const [name = '', unlocked = ''] = part
        return both(words.resetFor(personName(name)), unlocked ? words.unlocked : '')
      }
      break
    case 'CreateDoctor':
      if ((part = first(/^User (\S+) made a doctor in department (\d+)$/, details))) {
        const [name = '', id = ''] = part
        return both(personName(name), department(id))
      }
      break
    case 'ChangeDepartmentStatus':
      if ((part = first(/^Department ([\s\S]+) set to (active|inactive)$/, details))) {
        const [name = '', state = ''] = part
        return state === 'active' ? words.departmentOpened(name) : words.departmentClosed(name)
      }
      break
    case 'CreateDepartment':
      if ((part = first(/^Created department ([\s\S]+)$/, details))) return part[0] ?? null
      break
    case 'ChangeDoctorDepartment':
      if ((part = first(/^Doctor (\d+) moved from department (\d+) to (\d+)$/, details))) {
        const [id = '', from = '', to = ''] = part
        return words.movedDepartment(doctor(id), department(from), department(to))
      }
      break
    case 'CreateUser':
      if ((part = first(/^Created user (\S+)$/, details))) return words.username(part[0] ?? '')
      if ((part = first(/^Created admin (\S+) from the command line$/, details))) return words.adminFromCommandLine(part[0] ?? '')
      break
    case 'SignInFailed':
      if (details === 'Failed sign-in with an unknown username') return words.unknownUsername
      if ((part = first(/^Failed sign-in for user (\S+): wrong password$/, details))) return words.wrongPassword(part[0] ?? '')
      if ((part = first(/^Failed sign-in for user (\S+): demo accounts have no password sign-in$/, details))) return words.demoPassword(part[0] ?? '')
      if ((part = first(/^Sign-in refused for user (\S+): account locked$/, details))) return words.refusedLocked(part[0] ?? '')
      if ((part = first(/^Sign-in refused for user (\S+): account awaiting approval$/, details))) return words.refusedPending(part[0] ?? '')
      break
    case 'SignInLocked':
      if ((part = first(/^User (\S+) locked for (\d+) minutes after (\d+) wrong passwords in a row$/, details))) {
        const [name = '', minutes = '', count = ''] = part
        return words.locked(name, Number(minutes), Number(count))
      }
      break
  }
  return details
}

function cancelCause(cause: string, words: Messages['auditDetail'], doctor: (id: string) => string) {
  if (!cause) return ''
  let part: string[] | null
  if ((part = first(/^user (\S+) is no longer a doctor$/, cause))) return words.because.noLongerDoctor(personName(part[0] ?? ''))
  if ((part = first(/^time off for doctor (\d+)$/, cause))) return words.because.timeOff(doctor(part[0] ?? ''))
  if ((part = first(/^doctor (\S+) deactivated$/, cause))) return words.because.doctorPaused(personName(part[0] ?? ''))
  if ((part = first(/^department ([\s\S]+) deactivated$/, cause))) return words.because.departmentClosed(part[0] ?? '')
  if ((part = first(/^schedule change for doctor (\d+)$/, cause))) return words.because.hours(doctor(part[0] ?? ''))
  return cause
}
