import { useState } from 'react'
import type { AppointmentDto } from '../../api/client'
import { useCancelBooking } from '../../data/mutations'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { toast } from '../../ui/toastQueue'
import { emptyReason, reasonText, type ReasonValue } from '../shared/reason'
import { ReasonPicker } from '../shared/ReasonPicker'

type Props = {
  appointment: Pick<AppointmentDto, 'appointmentId' | 'doctorId' | 'patientId' | 'patientName' | 'appointmentTime'>
  doctorName: string
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

export function CancelDialog({ appointment, doctorName, isOpen, onOpenChange }: Props) {
  const { t, fmt } = useI18n()
  const cancel = useCancelBooking()
  const [reason, setReason] = useState<ReasonValue>(emptyReason)
  const [problem, setProblem] = useState<string | null>(null)
  const when = new Date(appointment.appointmentTime)

  const confirm = async () => {
    const text = reasonText(reason, t.reasons.cancel)
    if (!text) {
      setProblem(t.reasons.required)
      return
    }
    setProblem(null)
    try {
      await cancel.mutateAsync({ appointment, reason: text })
      toast.success(t.cancel.done(appointment.patientName))
      setReason(emptyReason)
      onOpenChange(false)
    } catch (failure) {
      setProblem(describeError(failure))
    }
  }

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setReason(emptyReason)
          setProblem(null)
        }
        onOpenChange(open)
      }}
      title={t.cancel.title(appointment.patientName)}
      safeLabel={t.cancel.keep}
      actionLabel={t.cancel.confirm}
      tone="danger"
      onAction={() => void confirm()}
      isPending={cancel.isPending}
    >
      <p>{t.cancel.lead(`${fmt.mediumDate(when)}, ${fmt.time(when)}`, doctorName)}</p>
      <ReasonPicker label={t.cancel.reasonLabel} options={t.reasons.cancel} value={reason} onChange={setReason} errorMessage={problem} />
      <p>{t.cancel.final}</p>
    </ConfirmDialog>
  )
}
