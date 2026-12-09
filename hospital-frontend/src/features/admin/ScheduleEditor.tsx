import type { DayOfWeek } from '../../api/client'
import { useI18n } from '../../i18n/useI18n'
import { weekOrder } from '../../lib/scheduleMath'
import { slotLengths, slotsInDay, type ScheduleDraft, type ScheduleProblems } from '../../lib/scheduleRules'
import { clockLabel } from '../../lib/time'
import { MultiToggle, Segmented, Switch } from '../../ui/Choice'
import { Select } from '../../ui/Select'
import { HoursRuler } from './HoursRuler'
import { breakChoices, withBreak } from './scheduleDraft'
import styles from './Admin.module.css'

type Props = {
  draft: ScheduleDraft
  onChange: (draft: ScheduleDraft) => void
  problems: ScheduleProblems | null
}

const startHours = Array.from({ length: 24 }, (_, hour) => hour)
const endHours = Array.from({ length: 24 }, (_, hour) => hour + 1)

export function ScheduleEditor({ draft, onChange, problems }: Props) {
  const { t, fmt } = useI18n()
  const slots = slotsInDay(draft)
  const hasBreak = draft.breakStartMinute !== null && draft.breakEndMinute !== null
  const choices = breakChoices(draft)
  const problem = (key: keyof ScheduleProblems) => {
    const found = problems?.[key]
    return found ? t.doctors.problems[found] : null
  }

  return (
    <div className={styles.editor}>
      <div className={styles.preview}>
        <HoursRuler
          startMinutes={draft.startHour * 60}
          endMinutes={draft.endHour * 60}
          breakStart={draft.breakStartMinute}
          breakEnd={draft.breakEndMinute}
          label={t.doctors.preview}
        />
        <p className={styles.previewText}>
          {slots > 0 ? t.doctors.slotsPerDay(slots, draft.workingDays.length) : t.doctors.noSlots}
        </p>
      </div>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>{t.doctors.groupHours}</legend>
        <div className={styles.pair}>
          <Select
            label={t.doctors.starts}
            options={startHours.map((hour) => ({ id: hour, label: clockLabel(hour * 60) }))}
            value={draft.startHour}
            onChange={(startHour) => onChange({ ...draft, startHour })}
          />
          <Select
            label={t.doctors.ends}
            options={endHours.map((hour) => ({ id: hour, label: clockLabel(hour * 60) }))}
            value={draft.endHour}
            onChange={(endHour) => onChange({ ...draft, endHour })}
          />
        </div>
        {problem('hours') && <p className={styles.problem} role="alert">{problem('hours')}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>{t.doctors.groupSlot}</legend>
        <Segmented
          label={t.doctors.groupSlot}
          size="sm"
          options={slotLengths.map((minutes) => ({ id: minutes, label: t.doctors.minutes(minutes) }))}
          value={draft.slotDurationMin}
          onChange={(slotDurationMin) => onChange({ ...draft, slotDurationMin })}
        />
        {problem('slot') && <p className={styles.problem} role="alert">{problem('slot')}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>{t.doctors.groupDays}</legend>
        <MultiToggle<DayOfWeek>
          label={t.doctors.groupDays}
          options={weekOrder.map((day) => ({ id: day, label: fmt.weekday(day), title: fmt.weekday(day, 'long') }))}
          value={draft.workingDays}
          onChange={(workingDays) => onChange({ ...draft, workingDays })}
          errorMessage={problem('days')}
        />
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>{t.doctors.groupBreak}</legend>
        <Switch isSelected={hasBreak} onChange={(on) => onChange(withBreak(draft, on))}>
          {t.doctors.hasBreak}
        </Switch>
        {hasBreak && (
          <div className={styles.pair}>
            <Select
              label={t.doctors.breakFrom}
              options={choices.slice(0, -1).map((minute) => ({ id: minute, label: clockLabel(minute) }))}
              value={draft.breakStartMinute}
              onChange={(breakStartMinute) => onChange({ ...draft, breakStartMinute })}
            />
            <Select
              label={t.doctors.breakTo}
              options={choices.slice(1).map((minute) => ({ id: minute, label: clockLabel(minute) }))}
              value={draft.breakEndMinute}
              onChange={(breakEndMinute) => onChange({ ...draft, breakEndMinute })}
            />
          </div>
        )}
        {problem('break') && <p className={styles.problem} role="alert">{problem('break')}</p>}
      </fieldset>
    </div>
  )
}
