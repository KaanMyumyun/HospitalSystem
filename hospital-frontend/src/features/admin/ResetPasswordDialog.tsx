import { useEffect, useRef, useState } from 'react'
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { useResetPassword } from '../../data/mutations'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { personName } from '../../lib/names'
import { generatePassword } from '../../lib/password'
import { Button } from '../../ui/Button'
import { cx } from '../../ui/cx'
import { Pictogram } from '../../ui/Pictogram'
import overlay from '../../ui/Overlay.module.css'
import { PasswordReveal } from './PasswordReveal'
import styles from './Admin.module.css'

type Props = { userId: number; userName: string; locked: boolean; onClose: () => void }

type BodyProps = Props & { password: string | null; failure: string | null; pending: boolean; onConfirm: () => void }

function Body({ userName, locked, onClose, password, failure, pending, onConfirm }: BodyProps) {
  const { t } = useI18n()
  const safe = useRef<HTMLButtonElement>(null)
  const done = useRef<HTMLButtonElement>(null)
  const name = personName(userName)

  useEffect(() => {
    if (password) done.current?.focus()
    else safe.current?.focus()
  }, [password])

  if (password) {
    return (
      <>
        <Heading slot="title" className={overlay.dialogTitle}>
          {t.staff.resetDoneTitle(name)}
        </Heading>
        <div className={overlay.dialogBody}>
          <PasswordReveal password={password} name={name} />
        </div>
        <div className={overlay.dialogActions}>
          <Button ref={done} variant="primary" onPress={onClose}>
            {t.common.done}
          </Button>
        </div>
      </>
    )
  }

  return (
    <>
      <Heading slot="title" className={overlay.dialogTitle}>
        {locked ? t.staff.resetUnlockTitle(name) : t.staff.resetTitle(name)}
      </Heading>
      <div className={overlay.dialogBody}>
        <p>{t.staff.resetLead}</p>
        {locked && <p>{t.staff.resetUnlocks}</p>}
        {failure && (
          <p className={styles.formError} role="alert">
            <Pictogram name="alert" />
            {failure}
          </p>
        )}
      </div>
      <div className={overlay.dialogActions}>
        <Button ref={safe} variant="secondary" onPress={onClose} isDisabled={pending}>
          {t.staff.keepPassword}
        </Button>
        <Button variant="primary" icon="key" onPress={onConfirm} isPending={pending}>
          {locked ? t.staff.resetAndUnlock : t.staff.reset}
        </Button>
      </div>
    </>
  )
}

export function ResetPasswordDialog(props: Props) {
  const reset = useResetPassword()
  const [password, setPassword] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const confirm = async () => {
    const next = generatePassword()
    setFailure(null)
    try {
      await reset.mutateAsync({ userId: props.userId, password: next })
      setPassword(next)
    } catch (error) {
      setFailure(describeError(error))
    }
  }

  return (
    <ModalOverlay
      isOpen
      onOpenChange={(open) => {
        if (!open && !reset.isPending) props.onClose()
      }}
      isDismissable={false}
      isKeyboardDismissDisabled={reset.isPending}
      className={cx(overlay.overlay, overlay.centered)}
    >
      <Modal className={overlay.modal}>
        <Dialog role="alertdialog" className={overlay.dialog}>
          <Body {...props} password={password} failure={failure} pending={reset.isPending} onConfirm={() => void confirm()} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
