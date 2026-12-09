import { useEffect, useRef, useState, type RefObject } from 'react'
import { Dialog, Heading, Popover } from 'react-aria-components'
import type { AppointmentDto } from '../../api/client'
import { currentTime } from '../../app/now'
import { moveBack, useMove } from '../../data/mutations'
import type { Reference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { personName } from '../../lib/names'
import type { Slot } from '../../types'
import { Button } from '../../ui/Button'
import { Pictogram } from '../../ui/Pictogram'
import { toast } from '../../ui/toastQueue'
import { instantOfSlotKey, slotKeyOf } from './model'
import overlay from '../../ui/Overlay.module.css'
import styles from './Reception.module.css'

type Props = {
  appointment: AppointmentDto
  target: Slot
  targetDoctorId: number
  reference: Reference
  triggerRef: RefObject<HTMLElement | null>
  onClose: () => void
  onMoved: (appointmentId: number) => void
}

export function MoveConfirm({ appointment, target, targetDoctorId, reference, triggerRef, onClose, onMoved }: Props) {
  const { t, fmt } = useI18n()
  const move = useMove()
  const [error, setError] = useState<string | null>(null)
  const primary = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    primary.current?.focus()
  }, [])
  const from = new Date(appointment.appointmentTime)
  const to = instantOfSlotKey(slotKeyOf(target.day, target.time))
  const fromDoctor = reference.doctor(appointment.doctorId)
  const toDoctor = reference.doctor(targetDoctorId)
  const describe = (instant: Date, doctorName: string | undefined) => `${fmt.mediumDate(instant)}, ${fmt.time(instant)} · ${doctorName ? personName(doctorName) : ''}`

  const confirm = async () => {
    setError(null)
    try {
      await move.mutateAsync({ appointment, to, doctorId: targetDoctorId })
      const back = { appointment: { ...appointment, doctorId: targetDoctorId }, to: from, doctorId: appointment.doctorId }
      toast.success(t.move.done(appointment.patientName, `${fmt.mediumDate(to)}, ${fmt.time(to)}`), {
        action:
          from.getTime() > currentTime()
            ? {
                label: t.move.undo,
                onAction: () => {
                  if (from.getTime() <= currentTime()) {
                    toast.error(t.move.undoTooLate)
                    return
                  }
                  moveBack(back).then(
                    () => toast.info(t.move.undone(appointment.patientName)),
                    (failure: unknown) => toast.error(t.move.undoFailed, { description: describeError(failure) }),
                  )
                },
              }
            : undefined,
      })
      onMoved(appointment.appointmentId)
    } catch (failure) {
      setError(describeError(failure))
    }
  }

  return (
    <Popover
      triggerRef={triggerRef}
      isOpen
      onOpenChange={(open) => {
        if (!open && !move.isPending) onClose()
      }}
      placement="end top"
      offset={8}
      className={overlay.popover}
    >
      <Dialog className={styles.moveDialog}>
        <Heading slot="title" className={styles.moveTitle}>
          {t.move.title(appointment.patientName)}
        </Heading>
        <dl className={styles.moveRoute}>
          <div>
            <dt>{t.move.from}</dt>
            <dd>{describe(from, fromDoctor?.name ?? appointment.doctorName)}</dd>
          </div>
          <Pictogram name="arrowRight" className={styles.moveArrow} />
          <div>
            <dt>{t.move.to}</dt>
            <dd className={styles.moveTo}>{describe(to, toDoctor?.name)}</dd>
          </div>
        </dl>
        {error && (
          <p role="alert" className={styles.inlineError}>
            {error}
          </p>
        )}
        <div className={overlay.dialogActions}>
          <Button variant="secondary" onPress={onClose} isDisabled={move.isPending}>
            {t.move.keep}
          </Button>
          <Button ref={primary} variant="primary" icon="move" onPress={() => void confirm()} isPending={move.isPending}>
            {t.move.confirm}
          </Button>
        </div>
      </Dialog>
    </Popover>
  )
}
