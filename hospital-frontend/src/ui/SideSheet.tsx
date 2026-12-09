import { useState, type ReactNode } from 'react'
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { IconButton } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { cx } from './cx'
import { LeaveGuard } from './LeaveGuard'
import styles from './Overlay.module.css'

type Props = {
  isOpen: boolean
  onClose: () => void
  title: ReactNode
  eyebrow?: ReactNode
  children: ReactNode
  footer?: ReactNode
  dirty?: boolean
  size?: 'normal' | 'wide'
  'aria-label'?: string
}

export function SideSheet({ isOpen, onClose, title, eyebrow, children, footer, dirty = false, size = 'normal', 'aria-label': ariaLabel }: Props) {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState(false)

  const requestClose = () => {
    if (dirty) setConfirming(true)
    else onClose()
  }

  return (
    <>
      <ModalOverlay
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) requestClose()
        }}
        isDismissable
        className={cx(styles.overlay, styles.sheetOverlay)}
      >
        <Modal className={styles.sheet} data-size={size}>
          <Dialog className={styles.sheetDialog} aria-label={ariaLabel}>
            <header className={styles.sheetHeader}>
              <div className={styles.sheetTitles}>
                {eyebrow && <span className={styles.sheetEyebrow}>{eyebrow}</span>}
                <Heading slot="title" className={styles.sheetTitle}>
                  {title}
                </Heading>
              </div>
              <IconButton icon="close" label={t.common.close} onPress={requestClose} />
            </header>
            <div className={styles.sheetBody}>{children}</div>
            {footer && <footer className={styles.sheetFooter}>{footer}</footer>}
          </Dialog>
        </Modal>
      </ModalOverlay>
      <ConfirmDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title={t.common.discardTitle}
        safeLabel={t.common.keepEditing}
        actionLabel={t.common.discard}
        tone="danger"
        onAction={() => {
          setConfirming(false)
          onClose()
        }}
      >
        <p>{t.common.discardText}</p>
      </ConfirmDialog>
      <LeaveGuard when={isOpen && dirty} historyOnly />
    </>
  )
}
