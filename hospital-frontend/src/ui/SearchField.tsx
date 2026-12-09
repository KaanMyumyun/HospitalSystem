import type { Ref } from 'react'
import { Button, Input, Label, SearchField as AriaSearchField, Text, type SearchFieldProps } from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { cx } from './cx'
import { Pictogram } from './Pictogram'
import styles from './Field.module.css'

type Props = Omit<SearchFieldProps, 'className' | 'children'> & {
  label: string
  hideLabel?: boolean
  placeholder?: string
  description?: string
  className?: string
  inputRef?: Ref<HTMLInputElement>
}

export function SearchField({ label, hideLabel, placeholder, description, className, inputRef, ...props }: Props) {
  const { t } = useI18n()
  return (
    <AriaSearchField {...props} className={cx(styles.field, styles.searchField, className)}>
      <Label className={cx(styles.label, hideLabel && 'visually-hidden')}>{label}</Label>
      <div className={styles.box}>
        <Pictogram name="search" className={styles.boxIcon} />
        <Input ref={inputRef} className={styles.input} placeholder={placeholder} />
        <Button className={cx(styles.boxButton, styles.clear)} aria-label={t.common.clearSearch}>
          <Pictogram name="close" size={16} />
        </Button>
      </div>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
    </AriaSearchField>
  )
}
