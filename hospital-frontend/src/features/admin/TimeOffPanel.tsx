import { useState } from 'react'
import type { ScheduleDto } from '../../api/client'
import { useNow } from '../../app/now'
import { useCan } from '../../data/can'
import { useAddTimeOff, useRemoveTimeOff } from '../../data/mutations'
import { withStrandingCheck } from '../../data/stranding'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { addDays, daysBetween, todayKey } from '../../lib/calendar'
import { Button, IconButton } from '../../ui/Button'
import { DateRangePicker, type DateRange } from '../../ui/DateField'
import { LockedAction } from '../../ui/LockedAction'
import { Pictogram } from '../../ui/Pictogram'
import { EmptyState } from '../../ui/States'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import styles from './Admin.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

export function TimeOffPanel({ schedule, doctorName }: { schedule: ScheduleDto; doctorName: string }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const today = todayKey(useNow())
  const add = useAddTimeOff()
  const remove = useRemoveTimeOff()
  const [range, setRange] = useState<DateRange | null>(null)
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const entries = [...(schedule.timeOff ?? [])].sort((left, right) => left.firstDay.localeCompare(right.firstDay))
  const current = entries.filter((entry) => entry.lastDay >= today)
  const past = entries.length - current.length

  const save = async () => {
    if (!range) {
      setProblem(t.timeOff.rangeRequired)
      focusInvalid()
      return
    }
    if (range.end < today) {
      setProblem(t.timeOff.inPast)
      focusInvalid()
      return
    }
    if (daysBetween(range.start, range.end) > 365) {
      setProblem(t.timeOff.tooLong)
      focusInvalid()
      return
    }
    setProblem(null)
    try {
      const result = await withStrandingCheck(
        (cancel) =>
          add.mutateAsync({
            scheduleId: schedule.scheduleId,
            input: { firstDay: range.start, lastDay: range.end, reason: reason.trim() || null },
            cancel,
          }),
        { title: t.timeOff.affectedTitle(doctorName), keepLabel: t.timeOff.keep },
      )
      if (result === null) return
      toast.success(t.timeOff.added(doctorName, fmt.dateOnlyRange(range.start, range.end)))
      setRange(null)
      setReason('')
    } catch (failure) {
      setProblem(describeError(failure))
    }
  }

  const removeEntry = async (timeOffId: number, label: string) => {
    try {
      await remove.mutateAsync({ scheduleId: schedule.scheduleId, timeOffId })
      toast.success(t.timeOff.removed(label))
    } catch (failure) {
      toast.error(t.timeOff.removeFailed, { description: describeError(failure) })
    }
  }

  return (
    <div className={styles.sheetSections}>
      <section className={styles.group} aria-labelledby="time-off-list">
        <h3 id="time-off-list" className={styles.legend}>
          {t.timeOff.planned}
        </h3>
        {current.length === 0 ? (
          <EmptyState compact icon="calendar" title={t.timeOff.none} />
        ) : (
          <ul className={styles.timeOffList}>
            {current.map((entry) => {
              const label = fmt.dateOnlyRange(entry.firstDay, entry.lastDay)
              const ongoing = entry.firstDay <= today
              return (
                <li key={entry.timeOffId} className={styles.timeOffItem}>
                  <span className={styles.timeOffText}>
                    <span className={styles.timeOffDates}>{label}</span>
                    <span className={styles.mutedText}>
                      {ongoing ? t.timeOff.ongoing : t.timeOff.days(daysBetween(entry.firstDay, entry.lastDay) + 1)}
                      {entry.reason ? ` · ${entry.reason}` : ''}
                    </span>
                  </span>
                  {can.manage ? (
                    <IconButton
                      icon="bin"
                      label={t.timeOff.remove(label)}
                      onPress={() => void removeEntry(entry.timeOffId, label)}
                      isDisabled={remove.isPending && remove.variables?.timeOffId === entry.timeOffId}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
        {past > 0 && <p className={styles.groupHint}>{t.timeOff.pastCount(past)}</p>}
      </section>

      <form
        ref={formRef}
        className={styles.group}
        aria-labelledby="time-off-add"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <h3 id="time-off-add" className={styles.legend}>
          {t.timeOff.addTitle}
        </h3>
        <DateRangePicker label={t.timeOff.dates} value={range} onChange={setRange} min={today} max={addDays(today, 730)} errorMessage={problem} isRequired />
        <TextField label={t.timeOff.reason} showOptional value={reason} onChange={setReason} maxLength={200} placeholder={t.timeOff.reasonPlaceholder} />
        <p className={styles.groupHint}>
          <Pictogram name="info" size={16} />
          {t.timeOff.hint}
        </p>
        <div className={styles.formActions}>
          {can.manage ? (
            <Button variant="primary" type="submit" icon="plus" isPending={add.isPending}>
              {t.timeOff.add}
            </Button>
          ) : (
            <LockedAction icon="plus">{t.timeOff.add}</LockedAction>
          )}
        </div>
      </form>
    </div>
  )
}
