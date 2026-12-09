import { useI18n } from '../../i18n/useI18n'
import { Choice } from '../../ui/Choice'
import { TextField } from '../../ui/TextField'
import type { ReasonValue } from './reason'
import styles from './Shared.module.css'

export function ReasonPicker({
  label,
  options,
  value,
  onChange,
  errorMessage,
}: {
  label: string
  options: readonly string[]
  value: ReasonValue
  onChange: (value: ReasonValue) => void
  errorMessage?: string | null
}) {
  const { t } = useI18n()
  const choices = [...options.map((option, index) => ({ id: String(index), label: option })), { id: 'other', label: t.reasons.other }]
  return (
    <div className={styles.reason}>
      <Choice
        label={label}
        options={choices}
        value={value.choice}
        onChange={(choice) => onChange({ ...value, choice })}
        errorMessage={value.choice === 'other' ? null : errorMessage}
        isRequired
      />
      {value.choice === 'other' && (
        <TextField
          label={t.reasons.otherLabel}
          value={value.other}
          onChange={(other) => onChange({ ...value, other })}
          maxLength={500}
          errorMessage={errorMessage}
          isRequired
        />
      )}
    </div>
  )
}
