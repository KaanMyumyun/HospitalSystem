import { useEffect, useState, type FormEvent } from 'react'
import { Dialog, Form, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { changeOwnPassword } from '../api/client'
import { isTypingTarget, singleKeyShortcuts } from '../app/preferences'
import { hasSearch, isDesk } from '../app/roles'
import { useSession } from '../data/session'
import { describeError } from '../i18n/errors'
import { useI18n } from '../i18n/useI18n'
import { isMac } from '../lib/platform'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { PasswordField } from '../ui/PasswordField'
import { Kbd } from '../ui/Signage'
import { toast } from '../ui/toastQueue'
import { openShellDialog, useShellDialog } from './dialogs'
import overlay from '../ui/Overlay.module.css'
import styles from './Shell.module.css'
import { useInvalidFocus } from '../ui/useInvalidFocus'

function Shortcuts({ close }: { close: () => void }) {
  const { t } = useI18n()
  const role = useSession()?.role
  const desk = isDesk(role)
  const mod = isMac ? '⌘' : 'Ctrl'
  const search: [string[], string][] = hasSearch(role)
    ? [
        [[mod, 'K'], t.shortcuts.search],
        [['/'], t.shortcuts.search],
      ]
    : []
  const timetable: [string[], string][] = desk
    ? [
        [['←', '↑', '→', '↓'], t.shortcuts.grid],
        [['Home', 'End'], t.shortcuts.rowEnds],
        [['PageUp', 'PageDown'], t.shortcuts.weeks],
        [['T'], t.shortcuts.today],
        [['M'], t.shortcuts.move],
        [['Enter'], t.shortcuts.open],
      ]
    : []
  const rows: [string[], string][] = [...search, [['?'], t.shortcuts.help], ...timetable, [['Esc'], desk ? t.shortcuts.close : t.shortcuts.closePanel]]
  return (
    <>
      <Heading slot="title" className={overlay.dialogTitle}>
        {t.shell.shortcuts}
      </Heading>
      <dl className={styles.shortcuts}>
        {rows.map(([combo, label], index) => (
          <div key={index} className={styles.shortcutRow}>
            <dt className={styles.shortcutKeys}>
              {combo.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.shortcutNote}>{desk ? t.shortcuts.note : t.shortcuts.noteOther}</p>
      <div className={overlay.dialogActions}>
        <Button variant="secondary" onPress={close}>
          {t.common.close}
        </Button>
      </div>
    </>
  )
}

function ChangePassword({ close }: { close: () => void }) {
  const { t } = useI18n()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [errors, setErrors] = useState<{ current?: string; next?: string; repeat?: string; form?: string }>({})
  const [pending, setPending] = useState(false)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found: typeof errors = {}
    if (!current) found.current = t.password.currentRequired
    if (next.length < 8) found.next = t.password.tooShort
    else if (next === current) found.next = t.password.same
    if (repeat !== next) found.repeat = t.password.mismatch
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusInvalid()
      return
    }
    setPending(true)
    try {
      await changeOwnPassword(current, next)
      toast.success(t.password.changed)
      close()
    } catch (error) {
      setErrors({ form: describeError(error) })
    } finally {
      setPending(false)
    }
  }

  return (
    <Form ref={formRef} onSubmit={submit} className={overlay.dialog} validationBehavior="aria">
      <Heading slot="title" className={overlay.dialogTitle}>
        {t.shell.changePassword}
      </Heading>
      <PasswordField label={t.password.current} value={current} onChange={setCurrent} errorMessage={errors.current} autoComplete="current-password" isRequired />
      <PasswordField
        label={t.password.next}
        value={next}
        onChange={setNext}
        errorMessage={errors.next}
        description={t.password.rule}
        autoComplete="new-password"
        isRequired
      />
      <PasswordField label={t.password.repeat} value={repeat} onChange={setRepeat} errorMessage={errors.repeat} autoComplete="new-password" isRequired />
      {errors.form && (
        <p role="alert" className={styles.formError}>
          {errors.form}
        </p>
      )}
      <div className={overlay.dialogActions}>
        <Button variant="secondary" onPress={close} isDisabled={pending}>
          {t.password.keep}
        </Button>
        <Button type="submit" variant="primary" isPending={pending}>
          {t.password.save}
        </Button>
      </div>
    </Form>
  )
}

export function ShellDialogs() {
  const open = useShellDialog()

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey && singleKeyShortcuts() && !isTypingTarget(event.target)) {
        event.preventDefault()
        openShellDialog('shortcuts')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <ModalOverlay
      isOpen={open !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) openShellDialog(null)
      }}
      isDismissable
      className={cx(overlay.overlay, overlay.centered)}
    >
      <Modal className={overlay.modal}>
        <Dialog className={open === 'shortcuts' ? overlay.dialog : undefined}>
          {({ close }) => (open === 'password' ? <ChangePassword close={close} /> : <Shortcuts close={close} />)}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
