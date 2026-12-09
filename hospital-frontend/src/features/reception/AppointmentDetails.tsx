import { useState } from 'react'
import { MenuTrigger } from 'react-aria-components'
import type { AppointmentDto } from '../../api/client'
import { useHistory } from '../../data/appointments'
import { historyDetail } from './historyDetail'
import { useCan } from '../../data/can'
import { useMark } from '../../data/mutations'
import type { Reference } from '../../data/reference'
import { useSession } from '../../data/session'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { addMinutes } from '../../lib/dates'
import { personName } from '../../lib/names'
import { isMarkable, isMovable, visitStatus } from '../../lib/visit'
import { Button, TextLink } from '../../ui/Button'
import { LockedAction } from '../../ui/LockedAction'
import { Menu, MenuItem, MenuPopover } from '../../ui/Menu'
import { Pictogram } from '../../ui/Pictogram'
import { StatusTag, ZoneTile } from '../../ui/Signage'
import { ErrorState, Skeleton } from '../../ui/States'
import { toast } from '../../ui/toastQueue'
import { CancelDialog } from './CancelDialog'
import styles from './Reception.module.css'
import { PhoneLink } from '../../ui/PhoneLink'

type Props = {
  appointment: AppointmentDto
  reference: Reference
  now: number
  onMove: (appointment: AppointmentDto) => void
}

export function AppointmentDetails({ appointment, reference, now, onMove }: Props) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const session = useSession()
  const mark = useMark()
  const [cancelling, setCancelling] = useState(false)
  const start = new Date(appointment.appointmentTime)
  const schedule = reference.schedule(appointment.doctorId)
  const doctor = reference.doctor(appointment.doctorId)
  const zone = reference.zone(doctor?.departmentId)
  const department = reference.department(doctor?.departmentId)
  const status = visitStatus(appointment, now)
  const markable = isMarkable(appointment, now)
  const movable = isMovable(appointment, now)
  const demo = Boolean(session?.demo)
  const doctorName = personName(doctor?.name ?? appointment.doctorName)
  const time = fmt.time(start)
  const end = schedule ? addMinutes(time, schedule.slotDurationMin) : null

  const setStatus = async (next: 'Completed' | 'NoShow') => {
    try {
      await mark.mutateAsync({ appointment, status: next })
      toast.success(next === 'Completed' ? t.appointment.markedSeen(appointment.patientName) : t.appointment.markedNoShow(appointment.patientName))
    } catch (failure) {
      toast.error(t.appointment.markFailed, { description: describeError(failure) })
    }
  }

  return (
    <div className={styles.details}>
      <div className={styles.detailsHead}>
        <h3 className={styles.patientName}>{appointment.patientName}</h3>
        <StatusTag status={status} />
      </div>

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>
            <Pictogram name="clock" size={16} />
            <span className="visually-hidden">{t.appointment.when}</span>
          </dt>
          <dd>
            <span className={styles.factStrong}>{fmt.fullDate(start)}</span>
            <span className={styles.factTime}>
              {time}
              {end ? `–${end}` : ''}
            </span>
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>
            <Pictogram name="stethoscope" size={16} />
            <span className="visually-hidden">{t.appointment.doctor}</span>
          </dt>
          <dd>
            <span className={styles.factStrong}>{doctorName}</span>
            <span className={styles.factZone}>
              <ZoneTile code={zone.code} hue={zone.hue} size="sm" />
              {department?.name}
            </span>
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>
            <Pictogram name="phone" size={16} />
            <span className="visually-hidden">{t.appointment.phone}</span>
          </dt>
          <dd>
            <PhoneLink number={appointment.patientPhoneNumber} />
          </dd>
        </div>
      </dl>

      <TextLink href={{ to: '/patients/$patientId', params: { patientId: String(appointment.patientId) } }} className={styles.recordLink}>
        {t.appointment.openRecord}
        <Pictogram name="arrowRight" size={16} />
      </TextLink>

      {markable && (
        <div className={styles.markBlock}>
          {appointment.status === 'Scheduled' ? (
            <>
              <p className={styles.markQuestion}>{t.appointment.didTheyCome}</p>
              <div className={styles.markButtons}>
                {can.markVisits ? (
                  <>
                    <Button variant="primary" icon="check" onPress={() => void setStatus('Completed')} isPending={mark.isPending && mark.variables?.status === 'Completed'} isDisabled={mark.isPending}>
                      {t.appointment.seen}
                    </Button>
                    <Button variant="secondary" icon="ban" onPress={() => void setStatus('NoShow')} isPending={mark.isPending && mark.variables?.status === 'NoShow'} isDisabled={mark.isPending}>
                      {t.appointment.noShow}
                    </Button>
                  </>
                ) : (
                  <>
                    <LockedAction icon="check">{t.appointment.seen}</LockedAction>
                    <LockedAction icon="ban">{t.appointment.noShow}</LockedAction>
                  </>
                )}
              </div>
            </>
          ) : can.markVisits ? (
            <MenuTrigger>
              <Button variant="secondary" size="sm" icon="pencil" isPending={mark.isPending}>
                {t.appointment.changeMark}
              </Button>
              <MenuPopover placement="bottom start">
                <Menu onAction={(key) => void setStatus(key === 'seen' ? 'Completed' : 'NoShow')} aria-label={t.appointment.changeMark}>
                  {appointment.status !== 'Completed' ? (
                    <MenuItem id="seen" icon="check">
                      {t.appointment.markAsSeen}
                    </MenuItem>
                  ) : null}
                  {appointment.status !== 'NoShow' ? (
                    <MenuItem id="no-show" icon="ban">
                      {t.appointment.markAsNoShow}
                    </MenuItem>
                  ) : null}
                </Menu>
              </MenuPopover>
            </MenuTrigger>
          ) : (
            <LockedAction icon="pencil" size="sm">
              {t.appointment.changeMark}
            </LockedAction>
          )}
        </div>
      )}

      {movable && (
        <div className={styles.actionsRow}>
          {can.book ? (
            <Button variant="secondary" icon="move" onPress={() => onMove(appointment)}>
              {t.appointment.move}
            </Button>
          ) : (
            <LockedAction icon="move">{t.appointment.move}</LockedAction>
          )}
        </div>
      )}

      {can.readHistory && <History appointmentId={appointment.appointmentId} />}
      {demo && <p className={styles.demoNote}>{t.appointment.historyDemo}</p>}

      {movable && (
        <div className={styles.dangerZone}>
          {can.book ? (
            <Button variant="destructive" icon="bin" onPress={() => setCancelling(true)}>
              {t.appointment.cancel}
            </Button>
          ) : (
            <LockedAction icon="bin" variant="destructive">
              {t.appointment.cancel}
            </LockedAction>
          )}
          <CancelDialog appointment={appointment} doctorName={doctorName} isOpen={cancelling} onOpenChange={setCancelling} />
        </div>
      )}
    </div>
  )
}

function History({ appointmentId }: { appointmentId: number }) {
  const { t, fmt } = useI18n()
  const history = useHistory(appointmentId)
  return (
    <section className={styles.history} aria-label={t.appointment.history}>
      <h4 className={styles.historyTitle}>{t.appointment.history}</h4>
      {history.isPending ? (
        <Skeleton lines={2} />
      ) : history.error ? (
        <ErrorState compact message={describeError(history.error)} onRetry={() => void history.refetch()} />
      ) : (
        <ol className={styles.historyList}>
          {history.data.map((entry, index) => (
            <li key={`${entry.createdAt}-${index}`} className={styles.historyItem}>
              <span className={styles.historyWhat}>{t.history.entry(entry.action, entry.actor)}</span>
              <time className={styles.historyWhen} dateTime={entry.createdAt}>
                {fmt.mediumDate(new Date(entry.createdAt))}, {fmt.time(new Date(entry.createdAt))}
              </time>
              {historyDetail(entry, t, fmt).map((line) => (
                <span key={line} className={styles.historyDetails}>
                  {line}
                </span>
              ))}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
