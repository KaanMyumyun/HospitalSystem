import { useId, type ReactNode } from 'react'
import {
  Label,
  Radio,
  RadioGroup,
  Switch as AriaSwitch,
  ToggleButton,
  ToggleButtonGroup,
  FieldError,
  type Key,
  type SwitchProps,
} from 'react-aria-components'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './Choice.module.css'
import field from './Field.module.css'

export function Switch({ children, className, ...props }: Omit<SwitchProps, 'className' | 'children'> & { children: ReactNode; className?: string }) {
  return (
    <AriaSwitch {...props} className={cx(styles.switch, className)}>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
      <span className={styles.switchLabel}>{children}</span>
    </AriaSwitch>
  )
}

type Segment<K extends Key> = { id: K; label: string; icon?: IconName; count?: number }

type SegmentedProps<K extends Key> = {
  label: string
  options: readonly Segment<K>[]
  value: K
  onChange: (value: K) => void
  size?: 'sm' | 'md'
  className?: string
}

export function Segmented<K extends Key>({ label, options, value, onChange, size = 'md', className }: SegmentedProps<K>) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const [next] = [...keys]
        if (next !== undefined) onChange(next as K)
      }}
      className={cx(styles.segmented, className)}
      data-size={size}
    >
      {options.map((option) => (
        <ToggleButton key={option.id} id={option.id} className={styles.segment}>
          {option.icon && <Pictogram name={option.icon} size={16} />}
          <span>{option.label}</span>
          {option.count !== undefined && <span className={styles.count}>{option.count}</span>}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

type MultiProps<K extends Key> = {
  label: string
  options: readonly { id: K; label: string; title?: string }[]
  value: readonly K[]
  onChange: (value: K[]) => void
  errorMessage?: string | null
  className?: string
}

export function MultiToggle<K extends Key>({ label, options, value, onChange, errorMessage, className }: MultiProps<K>) {
  const labelId = useId()
  const errorId = useId()
  return (
    <div className={cx(field.field, className)}>
      <span className={field.label} id={labelId}>
        {label}
      </span>
      <ToggleButtonGroup
        aria-labelledby={labelId}
        aria-describedby={errorMessage ? errorId : undefined}
        selectionMode="multiple"
        selectedKeys={value}
        onSelectionChange={(keys) => onChange(options.filter((option) => keys.has(option.id)).map((option) => option.id))}
        className={styles.multi}
      >
        {options.map((option) => (
          <ToggleButton key={option.id} id={option.id} className={styles.day}>
            {option.title ? (
              <>
                <span aria-hidden="true">{option.label}</span>
                <span className="visually-hidden">{option.title}</span>
              </>
            ) : (
              option.label
            )}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {errorMessage && (
        <span id={errorId} className={field.error} role="alert">
          {errorMessage}
        </span>
      )}
    </div>
  )
}

type ChoiceProps<K extends string> = {
  label: string
  hideLabel?: boolean
  options: readonly { id: K; label: string; description?: string }[]
  value: K | null
  onChange: (value: K) => void
  errorMessage?: string | null
  layout?: 'chips' | 'cards'
  className?: string
  isRequired?: boolean
}

export function Choice<K extends string>({ label, hideLabel, options, value, onChange, errorMessage, layout = 'chips', className, isRequired }: ChoiceProps<K>) {
  const baseId = useId()
  return (
    <RadioGroup
      value={value}
      onChange={(next) => onChange(next as K)}
      isInvalid={Boolean(errorMessage)}
      isRequired={isRequired}
      className={cx(field.field, className)}
    >
      <Label className={cx(field.label, hideLabel && 'visually-hidden')}>{label}</Label>
      <div className={layout === 'chips' ? styles.chips : styles.cards}>
        {options.map((option) => (
          <Radio
            key={option.id}
            value={option.id}
            className={layout === 'chips' ? styles.chip : styles.card}
            aria-labelledby={option.description ? `${baseId}-${option.id}-label` : undefined}
            aria-describedby={option.description ? `${baseId}-${option.id}-description` : undefined}
          >
            <span className={styles.radioMark} aria-hidden="true" />
            <span className={styles.radioText}>
              <span id={`${baseId}-${option.id}-label`} className={styles.radioLabel}>
                {option.label}
              </span>
              {option.description && (
                <span id={`${baseId}-${option.id}-description`} className={styles.radioDescription}>
                  {option.description}
                </span>
              )}
            </span>
          </Radio>
        ))}
      </div>
      <FieldError className={field.error}>
        <span role="alert">{errorMessage}</span>
      </FieldError>
    </RadioGroup>
  )
}
