import type { Ref } from 'react'
import {
  FieldError,
  Input,
  Label,
  Text,
  TextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { cx } from './cx'
import styles from './Field.module.css'

export type TextFieldProps = Omit<AriaTextFieldProps, 'className' | 'children' | 'spellCheck' | 'inputMode' | 'autoCapitalize'> & {
  label: string
  description?: string
  errorMessage?: string | null
  placeholder?: string
  multiline?: boolean
  showOptional?: boolean
  className?: string
  inputRef?: Ref<HTMLInputElement>
  inputMode?: 'text' | 'tel' | 'numeric' | 'email' | 'search'
  autoCapitalize?: 'off' | 'none' | 'on' | 'sentences' | 'words' | 'characters'
  spellCheck?: boolean
}

export function TextField({ label, description, errorMessage, placeholder, multiline, showOptional, className, inputRef, inputMode, autoCapitalize, spellCheck, isInvalid, ...props }: TextFieldProps) {
  const { t } = useI18n()
  return (
    <AriaTextField {...props} isInvalid={isInvalid ?? Boolean(errorMessage)} className={cx(styles.field, className)}>
      <Label className={styles.label}>
        {label}
        {showOptional && <span className={styles.optional}>{t.common.optional}</span>}
      </Label>
      <div className={styles.box}>
        {multiline ? (
          <TextArea className={cx(styles.input, styles.textarea)} placeholder={placeholder} />
        ) : (
          <Input ref={inputRef} className={styles.input} placeholder={placeholder} inputMode={inputMode} autoCapitalize={autoCapitalize} spellCheck={spellCheck} />
        )}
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
