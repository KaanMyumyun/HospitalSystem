import { parseDate, type CalendarDate } from '@internationalized/date'
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateField as AriaDateField,
  DateInput,
  DatePicker as AriaDatePicker,
  DateRangePicker as AriaDateRangePicker,
  DateSegment,
  Dialog,
  FieldError,
  Group,
  Heading,
  Label,
  Popover,
  RangeCalendar,
  Text,
} from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { cx } from './cx'
import { Pictogram } from './Pictogram'
import styles from './Field.module.css'
import overlay from './Overlay.module.css'

function toValue(key: string | null) {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
  try {
    return parseDate(key)
  } catch {
    return null
  }
}

function toKey(value: CalendarDate | null) {
  return value ? value.toString() : null
}

type Common = {
  label: string
  description?: string
  errorMessage?: string | null
  isRequired?: boolean
  isDisabled?: boolean
  className?: string
  min?: string
  max?: string
}

export function DateField({ label, description, errorMessage, isRequired, isDisabled, className, min, max, value, onChange }: Common & { value: string | null; onChange: (key: string | null) => void }) {
  return (
    <AriaDateField
      className={cx(styles.field, className)}
      value={toValue(value)}
      onChange={(next) => onChange(toKey(next))}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isInvalid={Boolean(errorMessage)}
      minValue={toValue(min ?? null) ?? undefined}
      maxValue={toValue(max ?? null) ?? undefined}
      granularity="day"
    >
      <Label className={styles.label}>{label}</Label>
      <div className={styles.box}>
        <DateInput className={styles.segments}>{(segment) => <DateSegment segment={segment} className={styles.segment} />}</DateInput>
      </div>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
    </AriaDateField>
  )
}

function CalendarHeader() {
  const { t } = useI18n()
  return (
    <header className={styles.calendarHeader}>
      <Button slot="previous" className={styles.boxButton} aria-label={t.common.previousMonth}>
        <Pictogram name="chevronLeft" />
      </Button>
      <Heading className={styles.calendarTitle} />
      <Button slot="next" className={styles.boxButton} aria-label={t.common.nextMonth}>
        <Pictogram name="chevronRight" />
      </Button>
    </header>
  )
}

export function DatePicker({ label, description, errorMessage, isRequired, isDisabled, className, min, max, value, onChange }: Common & { value: string | null; onChange: (key: string | null) => void }) {
  const { t } = useI18n()
  return (
    <AriaDatePicker
      className={cx(styles.field, className)}
      value={toValue(value)}
      onChange={(next) => onChange(toKey(next))}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isInvalid={Boolean(errorMessage)}
      minValue={toValue(min ?? null) ?? undefined}
      maxValue={toValue(max ?? null) ?? undefined}
      granularity="day"
    >
      <Label className={styles.label}>{label}</Label>
      <Group className={styles.box}>
        <DateInput className={styles.segments}>{(segment) => <DateSegment segment={segment} className={styles.segment} />}</DateInput>
        <Button className={styles.boxButton} aria-label={t.common.openCalendar}>
          <Pictogram name="calendar" />
        </Button>
      </Group>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
      <Popover className={cx(overlay.popover, styles.calendarPopover)} placement="bottom start">
        <Dialog aria-label={label}>
          <Calendar className={styles.calendar}>
            <CalendarHeader />
            <CalendarGrid className={styles.calendarGrid}>
              {(date) => <CalendarCell date={date} className={styles.cell} />}
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </AriaDatePicker>
  )
}

export type DateRange = { start: string; end: string }

export function DateRangePicker({ label, description, errorMessage, isRequired, isDisabled, className, min, max, value, onChange }: Common & { value: DateRange | null; onChange: (range: DateRange | null) => void }) {
  const { t } = useI18n()
  const start = toValue(value?.start ?? null)
  const end = toValue(value?.end ?? null)
  return (
    <AriaDateRangePicker
      className={cx(styles.field, className)}
      value={start && end ? { start, end } : null}
      onChange={(next) => onChange(next ? { start: next.start.toString(), end: next.end.toString() } : null)}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isInvalid={Boolean(errorMessage)}
      minValue={toValue(min ?? null) ?? undefined}
      maxValue={toValue(max ?? null) ?? undefined}
      granularity="day"
    >
      <Label className={styles.label}>{label}</Label>
      <Group className={styles.box}>
        <DateInput slot="start" className={styles.segments}>
          {(segment) => <DateSegment segment={segment} className={styles.segment} />}
        </DateInput>
        <span aria-hidden="true" className={styles.description}>
          –
        </span>
        <DateInput slot="end" className={styles.segments}>
          {(segment) => <DateSegment segment={segment} className={styles.segment} />}
        </DateInput>
        <Button className={styles.boxButton} aria-label={t.common.openCalendar}>
          <Pictogram name="calendar" />
        </Button>
      </Group>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
      <Popover className={cx(overlay.popover, styles.calendarPopover)} placement="bottom start">
        <Dialog aria-label={label}>
          <RangeCalendar className={styles.calendar} data-range="">
            <CalendarHeader />
            <CalendarGrid className={styles.calendarGrid}>
              {(date) => <CalendarCell date={date} className={styles.cell} />}
            </CalendarGrid>
          </RangeCalendar>
        </Dialog>
      </Popover>
    </AriaDateRangePicker>
  )
}
