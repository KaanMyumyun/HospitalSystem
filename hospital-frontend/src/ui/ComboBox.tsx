import type { ReactNode, Ref } from 'react'
import {
  Button,
  ComboBox as AriaComboBox,
  FieldError,
  Header,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
  Text,
  type ComboBoxProps as AriaComboBoxProps,
  type ListBoxItemProps,
} from 'react-aria-components'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import styles from './Field.module.css'
import overlay from './Overlay.module.css'

type Props<T extends object> = Omit<AriaComboBoxProps<T>, 'children' | 'className'> & {
  label: string
  hideLabel?: boolean
  description?: string
  errorMessage?: string | null
  placeholder?: string
  icon?: IconName
  emptyText?: string
  showButton?: boolean
  isLoading?: boolean
  className?: string
  popoverClassName?: string
  inputRef?: Ref<HTMLInputElement>
  inputSuffix?: ReactNode
  children: ReactNode | ((item: T) => ReactNode)
}

export function ComboBox<T extends object>({
  label,
  hideLabel,
  description,
  errorMessage,
  placeholder,
  icon,
  emptyText,
  showButton = true,
  isLoading,
  className,
  popoverClassName,
  inputRef,
  inputSuffix,
  children,
  isInvalid,
  ...props
}: Props<T>) {
  return (
    <AriaComboBox {...props} isInvalid={isInvalid ?? Boolean(errorMessage)} className={cx(styles.field, className)}>
      <Label className={cx(styles.label, hideLabel && 'visually-hidden')}>{label}</Label>
      <div className={styles.box} data-loading={isLoading || undefined}>
        {icon && <Pictogram name={icon} className={styles.boxIcon} />}
        <Input ref={inputRef} className={styles.input} placeholder={placeholder} />
        {inputSuffix}
        {showButton && (
          <Button className={styles.boxButton}>
            <Pictogram name="chevronDown" size={16} />
          </Button>
        )}
      </div>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
      <Popover className={cx(overlay.popover, popoverClassName)} offset={4} placement="bottom start">
        <ListBox<T>
          className={styles.listbox}
          renderEmptyState={() => <div className={styles.empty}>{emptyText}</div>}
        >
          {children}
        </ListBox>
      </Popover>
    </AriaComboBox>
  )
}

type OptionProps = Omit<ListBoxItemProps, 'className' | 'children'> & {
  label: ReactNode
  description?: ReactNode
  icon?: IconName
  className?: string
}

export function ComboOption({ label, description, icon, className, ...props }: OptionProps) {
  return (
    <ListBoxItem {...props} className={cx(styles.option, className)}>
      {icon ? <Pictogram name={icon} size={16} /> : <span aria-hidden="true" />}
      <span className={styles.optionText}>
        <Text slot="label" className={styles.optionLabel}>
          {label}
        </Text>
        {description && (
          <Text slot="description" className={styles.optionDescription}>
            {description}
          </Text>
        )}
      </span>
    </ListBoxItem>
  )
}

export function ComboSection({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <ListBoxSection id={id}>
      <Header className={styles.sectionHeader}>{title}</Header>
      {children}
    </ListBoxSection>
  )
}
