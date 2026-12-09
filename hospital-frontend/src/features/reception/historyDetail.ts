import type { Messages } from '../../i18n/en'
import type { Formatters } from '../../i18n/format'
import { dayOf } from '../../lib/calendar'
import { personName } from '../../lib/names'

type Entry = { action: string; details: string | null }

const statusWords = { completed: 'seen', 'no-show': 'noShow', scheduled: 'booked' } as const

function statusOf(word: string, t: Messages) {
  const key = statusWords[word as keyof typeof statusWords]
  return key ? t.status[key] : word
}

export function historyDetail(entry: Entry, t: Messages, fmt: Formatters): string[] {
  const details = entry.details?.trim() ?? ''
  if (!details) return []
  if (entry.action === 'CreateAppointment' && /^Created appointment for doctor \d+$/.test(details)) return []
  if (entry.action === 'MoveAppointment') {
    const moved = /^Moved appointment \d+ from (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) to (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})(?:, from (\S+) to (\S+))?$/.exec(details)
    if (moved) {
      const [, fromDay = '', fromTime = '', toDay = '', toTime = '', fromDoctor, toDoctor] = moved
      const lines = [t.history.moved(`${fmt.mediumDate(dayOf(fromDay))}, ${fromTime}`, `${fmt.mediumDate(dayOf(toDay))}, ${toTime}`)]
      if (fromDoctor && toDoctor) lines.push(t.history.movedDoctor(personName(fromDoctor), personName(toDoctor)))
      return lines
    }
  }
  if (entry.action === 'CancelAppointment') {
    const reason = /\. Reason: ([\s\S]+)$/.exec(details)
    if (reason?.[1]) return [t.patients.reason(reason[1].trim())]
  }
  if (entry.action === 'ChangeAppointmentStatus') {
    const marked = /^Appointment \d+ marked (completed|no-show) \(was (scheduled|completed|no-show)\)$/.exec(details)
    if (marked) {
      const [, now = '', before = ''] = marked
      return [before === 'scheduled' ? statusOf(now, t) : t.history.remarked(statusOf(before, t), statusOf(now, t))]
    }
  }
  return [details]
}
