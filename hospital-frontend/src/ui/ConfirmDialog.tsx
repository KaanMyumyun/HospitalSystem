import { useEffect, useRef, type ReactNode } from 'react'
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { Button } from './Button'
import { cx } from './cx'
import styles from './Overlay.module.css'

type Props = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children?: ReactNode
  safeLabel: string
  actionLabel: string
  onAction: () => void
  tone?: 'danger' | 'default'
  isPending?: boolean
  isActionDisabled?: boolean
  size?: 'normal' | 'wide'
}

function Body({ title, children, safeLabel, actionLabel, onAction, tone, isPending, isActionDisabled, close }: Omit<Props, 'isOpen' | 'onOpenChange' | 'size'> & { close: () => void }) {
  const safe = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    safe.current?.focus()
  }, [])
  return (
    <>
      <Heading slot="title" className={styles.dialogTitle}>
        {title}
      </Heading>
      {children && <div className={styles.dialogBody}>{children}</div>}
      <div className={styles.dialogActions}>
        <Button ref={safe} variant="secondary" onPress={close} isDisabled={isPending}>
          {safeLabel}
        </Button>
        <Button
          variant={tone === 'danger' ? 'destructiveSolid' : 'primary'}
          onPress={onAction}
          isPending={isPending}
          isDisabled={isActionDisabled}
        >
          {actionLabel}
        </Button>
      </div>
    </>
  )
}

export function ConfirmDialog({ isOpen, onOpenChange, size = 'normal', ...props }: Props) {
  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={!props.isPending}
      isKeyboardDismissDisabled={props.isPending}
      className={cx(styles.overlay, styles.centered)}
    >
      <Modal className={styles.modal} data-size={size}>
        <Dialog role="alertdialog" className={styles.dialog}>
          {({ close }) => <Body {...props} close={close} />}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
