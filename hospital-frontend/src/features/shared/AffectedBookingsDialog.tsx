import { useState } from 'react'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { useStrandingRequest, type StrandingRequest } from '../../data/stranding'
import { personName } from '../../lib/names'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { emptyReason, reasonText, type ReasonValue } from './reason'
import { ReasonPicker } from './ReasonPicker'
import styles from './Shared.module.css'

const shown = 5

function spacedInitials(initials: string) {
  return /^\p{Lu}{2,3}$/u.test(initials) ? `${[...initials].join('. ')}.` : initials
}

function Content({ request }: { request: StrandingRequest }) {
  const { t, fmt } = useI18n()
  const [reason, setReason] = useState<ReasonValue>(emptyReason)
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const { error } = request
  const options = t.reasons.affected
  const more = Math.max(0, error.count - Math.min(shown, error.bookings.length))

  const confirm = async () => {
    const text = reasonText(reason, options)
    if (!text) {
      setProblem(t.reasons.required)
      return
    }
    setProblem(null)
    setPending(true)
    try {
      await request.confirm(text)
    } catch (failure) {
      setProblem(describeError(failure))
    } finally {
      setPending(false)
    }
  }

  return (
    <ConfirmDialog
      isOpen
      onOpenChange={(open) => {
        if (!open && !pending) request.keep()
      }}
      title={request.title}
      safeLabel={request.keepLabel}
      actionLabel={t.affected.confirm(error.count)}
      tone="danger"
      onAction={() => void confirm()}
      isPending={pending}
      size="wide"
    >
      <p>{t.affected.lead(error.count)}</p>
      <div className={styles.affectedHead} aria-hidden="true">
        <span>{t.affected.when}</span>
        <span>{t.affected.doctor}</span>
        <span>{t.affected.patient}</span>
      </div>
      <ul className={styles.affected} aria-label={t.affected.listLabel}>
        {error.bookings.slice(0, shown).map((booking) => (
          <li key={booking.appointmentId} className={styles.affectedRow}>
            <span className={styles.affectedWhen}>
              {fmt.mediumDate(new Date(booking.appointmentTime))}, {fmt.time(new Date(booking.appointmentTime))}
            </span>{' '}
            <span>{personName(booking.doctorName)}</span>{' '}
            <span className={styles.affectedWho}>
              <span className="visually-hidden">{t.affected.patient} </span>
              {spacedInitials(booking.patientInitials)}
            </span>
          </li>
        ))}
        {more > 0 && <li className={styles.affectedMore}>{t.affected.more(more)}</li>}
      </ul>
      <ReasonPicker label={t.affected.reasonLabel} options={options} value={reason} onChange={setReason} errorMessage={problem} />
    </ConfirmDialog>
  )
}

export function AffectedBookingsDialog() {
  const request = useStrandingRequest()
  if (!request) return null
  return <Content key={request.id} request={request} />
}
