import type { Key } from 'react-aria-components'
import {
  Button,
  FieldError,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
  Text,
} from 'react-aria-components'
import { cx } from './cx'
import { Pictogram } from './Pictogram'
import styles from './Field.module.css'
import overlay from './Overlay.module.css'

export type Option<K extends Key = Key> = { id: K; label: string; description?: string; isDisabled?: boolean }

type Props<K extends Key> = {
  label: string
  hideLabel?: boolean
  options: readonly Option<K>[]
  value: K | null
  onChange: (value: K) => void
  description?: string
  errorMessage?: string | null
  placeholder?: string
  isDisabled?: boolean
  isRequired?: boolean
  className?: string
  name?: string
}

export function Select<K extends Key>({ label, hideLabel, options, value, onChange, description, errorMessage, placeholder, isDisabled, isRequired, className, name }: Props<K>) {
  const disabledKeys = options.filter((option) => option.isDisabled).map((option) => option.id)
  return (
    <AriaSelect
      className={cx(styles.field, className)}
      value={value}
      onChange={(key) => {
        if (key !== null) onChange(key as K)
      }}
      isDisabled={isDisabled}
      isRequired={isRequired}
      isInvalid={Boolean(errorMessage)}
      placeholder={placeholder}
      disabledKeys={disabledKeys}
      name={name}
    >
      <Label className={cx(styles.label, hideLabel && 'visually-hidden')}>{label}</Label>
      <Button className={styles.trigger}>
        <SelectValue className={styles.value}>{({ isPlaceholder, selectedText, defaultChildren }) => (isPlaceholder ? defaultChildren : selectedText)}</SelectValue>
        <Pictogram name="chevronDown" size={16} />
      </Button>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
      <Popover className={overlay.popover} offset={4}>
        <ListBox className={styles.listbox} items={options}>
          {(option) => (
            <ListBoxItem id={option.id} textValue={option.label} className={styles.option}>
              <Pictogram name="check" size={16} className={styles.check} />
              <span className={styles.optionText}>
                <Text slot="label" className={styles.optionLabel}>
                  {option.label}
                </Text>
                {option.description && (
                  <Text slot="description" className={styles.optionDescription}>
                    {option.description}
                  </Text>
                )}
              </span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  )
}
