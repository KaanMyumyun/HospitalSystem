import { useState } from 'react'
import { FieldError, Input, Label, Text, TextField as AriaTextField, ToggleButton, type TextFieldProps } from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { cx } from './cx'
import { Pictogram } from './Pictogram'
import styles from './Field.module.css'

type Props = Omit<TextFieldProps, 'className' | 'children' | 'type'> & {
  label: string
  description?: string
  errorMessage?: string | null
  className?: string
}

export function PasswordField({ label, description, errorMessage, className, isInvalid, ...props }: Props) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(false)
  return (
    <AriaTextField
      {...props}
      type={visible ? 'text' : 'password'}
      isInvalid={isInvalid ?? Boolean(errorMessage)}
      className={cx(styles.field, className)}
    >
      <Label className={styles.label}>{label}</Label>
      <div className={styles.box}>
        <Input className={styles.input} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
        <ToggleButton
          className={styles.boxButton}
          isSelected={visible}
          onChange={setVisible}
          aria-label={t.common.showPassword}
        >
          <Pictogram name={visible ? 'eyeOff' : 'eye'} />
        </ToggleButton>
      </div>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
    </AriaTextField>
  )
}
