import { useParams } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { MenuTrigger } from 'react-aria-components'
import { ApiError, type PatientAppointmentDto, type PatientDetailsDto } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import { useCan } from '../../data/can'
import { useMark } from '../../data/mutations'
import { usePatient } from '../../data/patients'
import { useReference, type Reference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { addDays, dayOf, keyOf, mondayOf, todayKey } from '../../lib/calendar'
import { ageOn } from '../../lib/dates'
import { personName } from '../../lib/names'
import { visitStatus } from '../../lib/visit'
import { Breadcrumbs } from '../../ui/Breadcrumbs'
import { Button, IconButton, LinkButton } from '../../ui/Button'
import { LockedAction } from '../../ui/LockedAction'
import { Menu, MenuItem, MenuPopover } from '../../ui/Menu'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pictogram } from '../../ui/Pictogram'
import { Panel, StatusTag, ZoneTile } from '../../ui/Signage'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import { toast } from '../../ui/toastQueue'
import { CancelDialog } from '../reception/CancelDialog'
import { EditPatientSheet } from './EditPatientSheet'
import styles from './Patients.module.css'
import { PhoneLink } from '../../ui/PhoneLink'

function receptionSearch(visit: PatientAppointmentDto, extra: { move?: number } = {}) {
  return {
    doctor: visit.doctorId,
    week: mondayOf(keyOf(new Date(visit.appointmentTime))),
    appt: visit.appointmentId,
    ...extra,
  }
}

export function PatientRecord() {
  const { t } = useI18n()
  const { patientId } = useParams({ from: '/app/patients/$patientId' })
  const id = /^\d{1,9}$/.test(patientId) && Number(patientId) > 0 ? Number(patientId) : undefined
  const record = usePatient(id)
  const notFound = id === undefined || (record.error instanceof ApiError && record.error.status === 404)
  useDocumentTitle(record.data?.name ?? t.patients.recordTitle)

  const crumbs = [{ label: t.nav.patients, href: { to: '/patients' } as const }, { label: record.data?.name ?? t.patients.recordTitle }]

  if (notFound) {
    return (
      <Page width="narrow">
        <PageHeading title={t.patients.notFoundTitle} before={<Breadcrumbs items={crumbs} label={t.common.breadcrumbs} />} />
        <EmptyState
          icon="search"
          title={t.patients.notFoundText}
          action={
            <LinkButton variant="secondary" icon="arrowLeft" href={{ to: '/patients' }}>
              {t.patients.backToList}
            </LinkButton>
          }
        />
      </Page>
    )
  }

  if (!record.data) {
    return (
      <Page width="narrow">
        <PageHeading title={t.patients.recordTitle} before={<Breadcrumbs items={crumbs} label={t.common.breadcrumbs} />} />
        {record.error ? (
          <ErrorState message={describeError(record.error)} onRetry={() => void record.refetch()} />
        ) : (
          <Skeleton lines={6} label={t.patients.loadingRecord} />
        )}
      </Page>
    )
  }

  return <Record patient={record.data} crumbs={crumbs} />
}

type Crumbs = Parameters<typeof Breadcrumbs>[0]['items']

function Record({ patient, crumbs }: { patient: PatientDetailsDto; crumbs: Crumbs }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const now = useNow()
  const today = todayKey(now)
  const reference = useReference()
  const [editing, setEditing] = useState(false)
  const [cancelling, setCancelling] = useState<PatientAppointmentDto | null>(null)

  const { upcoming, past, counts } = useMemo(() => {
    const sorted = [...patient.appointments].sort((left, right) => left.appointmentTime.localeCompare(right.appointmentTime))
    const isUpcoming = (visit: PatientAppointmentDto) => visit.status === 'Scheduled' && new Date(visit.appointmentTime).getTime() > now
    const upcomingVisits = sorted.filter(isUpcoming)
    const pastVisits = sorted.filter((visit) => !isUpcoming(visit)).reverse()
    return {
      upcoming: upcomingVisits,
      past: pastVisits,
      counts: {
        seen: sorted.filter((visit) => visit.status === 'Completed').length,
        upcoming: upcomingVisits.length,
        noShows: sorted.filter((visit) => visit.status === 'NoShow').length,
        cancelled: sorted.filter((visit) => visit.status === 'Cancelled').length,
      },
    }
  }, [patient.appointments, now])

  const thisMonday = mondayOf(today)
  const weeks = useMemo(() => {
    const groups: { monday: string; visits: PatientAppointmentDto[] }[] = []
    for (const visit of upcoming) {
      const monday = mondayOf(keyOf(new Date(visit.appointmentTime)))
      const last = groups.at(-1)
      if (last?.monday === monday) last.visits.push(visit)
      else groups.push({ monday, visits: [visit] })
    }
    return groups
  }, [upcoming])


  const actions = (
    <>
      {can.editPatients ? (
        <Button variant="secondary" icon="pencil" onPress={() => setEditing(true)}>
          {t.patients.edit}
        </Button>
      ) : (
        <LockedAction icon="pencil">{t.patients.edit}</LockedAction>
      )}
      {can.book ? (
        <LinkButton variant="primary" icon="calendarPlus" href={{ to: '/reception', search: { book: 'new', patient: patient.patientId } }}>
          {t.patients.bookVisit}
        </LinkButton>
      ) : (
        <LockedAction icon="calendarPlus">{t.patients.bookVisit}</LockedAction>
      )}
    </>
  )

  return (
    <Page width="narrow">
      <PageHeading
        title={patient.name}
        eyebrow={t.patients.recordEyebrow}
        before={<Breadcrumbs items={crumbs} label={t.common.breadcrumbs} />}
        subtitle={
          <span className={styles.identity}>
            <span>
              <Pictogram name="calendar" size={16} />
              {t.patients.bornOn(fmt.dateOnly(patient.dateOfBirth, 'long'), ageOn(patient.dateOfBirth, today))}
            </span>
            <span>
              <Pictogram name="phone" size={16} />
              <PhoneLink number={patient.phoneNumber} />
            </span>
          </span>
        }
        actions={actions}
      />

      <div className={styles.record}>
        <dl className={styles.counts} aria-label={t.patients.countsLabel}>
          <div className={styles.count}>
            <dt>{t.patients.countSeen}</dt>
            <dd>{fmt.number(counts.seen)}</dd>
          </div>
          <div className={styles.count}>
            <dt>{t.patients.countUpcoming}</dt>
            <dd>{fmt.number(counts.upcoming)}</dd>
          </div>
          <div className={styles.count} data-tone={counts.noShows > 0 ? 'attention' : undefined}>
            <dt>{t.patients.countNoShows}</dt>
            <dd>{fmt.number(counts.noShows)}</dd>
          </div>
          <div className={styles.count}>
            <dt>{t.patients.countCancelled}</dt>
            <dd>{fmt.number(counts.cancelled)}</dd>
          </div>
        </dl>

        <Panel title={t.patients.upcomingTitle} tone="plain">
          {upcoming.length === 0 ? (
            <EmptyState compact icon="calendar" title={t.patients.noUpcoming}>
              {can.book ? t.patients.noUpcomingHint : null}
            </EmptyState>
          ) : (
            <div className={styles.history}>
              {weeks.map((group) => {
                const label =
                  group.monday === thisMonday ? t.patients.thisWeek : group.monday === addDays(thisMonday, 7) ? t.patients.nextWeek : t.patients.weekOf(fmt.mediumDate(dayOf(group.monday)))
                return (
                  <section key={group.monday} className={styles.monthGroup} aria-label={label}>
                    {weeks.length > 1 && (
                      <h3 className={styles.monthHeading} aria-hidden="true">
                        {label}
                      </h3>
                    )}
                    <ul className={styles.visits}>
                      {group.visits.map((visit) => (
                        <UpcomingVisit key={visit.appointmentId} visit={visit} reference={reference.data} onCancel={() => setCancelling(visit)} />
                      ))}
                    </ul>
                  </section>
                )
              })}
            </div>
          )}
        </Panel>

        <Panel title={t.patients.historyTitle} tone="plain">
          {past.length === 0 ? (
            <EmptyState compact icon="history" title={t.patients.noHistory} />
          ) : (
            <History visits={past} patient={patient} reference={reference.data} now={now} />
          )}
        </Panel>
      </div>

      {editing && <EditPatientSheet patient={patient} today={today} onClose={() => setEditing(false)} />}
      {cancelling && (
        <CancelDialog
          appointment={{ ...cancelling, patientId: patient.patientId, patientName: patient.name }}
          doctorName={personName(cancelling.doctorName)}
          isOpen
          onOpenChange={(open) => {
            if (!open) setCancelling(null)
          }}
        />
      )}
    </Page>
  )
}

function DoctorLine({ visit, reference }: { visit: PatientAppointmentDto; reference: Reference | undefined }) {
  const doctor = reference?.doctor(visit.doctorId)
  const zone = reference?.zone(doctor?.departmentId)
  const department = reference?.department(doctor?.departmentId)
  return (
    <span className={styles.visitDoctor}>
      {zone && <ZoneTile code={zone.code} hue={zone.hue} size="sm" />}
      <span>
        {personName(visit.doctorName)}
        {department ? ` · ${department.name}` : ''}
      </span>
    </span>
  )
}

function UpcomingVisit({ visit, reference, onCancel }: { visit: PatientAppointmentDto; reference: Reference | undefined; onCancel: () => void }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const start = new Date(visit.appointmentTime)
  const when = `${fmt.mediumDate(start)}, ${fmt.time(start)}`
  return (
    <li className={styles.visit}>
      <span className={styles.dateBlock} aria-hidden="true">
        <span className={styles.dateWeekday}>{fmt.weekdayShort(start)}</span>
        <span className={styles.dateDay}>{fmt.dayOfMonth(start)}</span>
        <span className={styles.dateMonth}>{fmt.monthShort(start)}</span>
      </span>
      <div className={styles.visitMain}>
        <span className={styles.visitTop}>
          <span className={styles.visitTime}>
            <span className="visually-hidden">{fmt.longDate(start)}, </span>
            {fmt.time(start)}
          </span>
          <StatusTag status="booked" size="sm" />
        </span>
        <DoctorLine visit={visit} reference={reference} />
      </div>
      <div className={styles.visitActions}>
        <LinkButton size="sm" variant="tertiary" iconAfter="arrowRight" href={{ to: '/reception', search: receptionSearch(visit) }} aria-label={t.patients.openVisit(when)}>
          {t.patients.open}
        </LinkButton>
        {can.book ? (
          <>
            <LinkButton
              size="sm"
              variant="secondary"
              icon="move"
              href={{ to: '/reception', search: receptionSearch(visit, { move: visit.appointmentId }) }}
              aria-label={t.patients.moveVisit(when)}
            >
              {t.appointment.move}
            </LinkButton>
            <MenuTrigger>
              <IconButton icon="more" size="sm" label={t.patients.moreActions(when)} />
              <MenuPopover>
                <Menu aria-label={t.patients.moreActions(when)} onAction={onCancel}>
                  <MenuItem id="cancel" icon="bin" tone="danger">
                    {t.appointment.cancel}
                  </MenuItem>
                </Menu>
              </MenuPopover>
            </MenuTrigger>
          </>
        ) : (
          <LockedAction size="sm" icon="move">
            {t.appointment.move}
          </LockedAction>
        )}
      </div>
    </li>
  )
}

function History({ visits, patient, reference, now }: { visits: PatientAppointmentDto[]; patient: PatientDetailsDto; reference: Reference | undefined; now: number }) {
  const { fmt } = useI18n()
  const months = useMemo(() => {
    const groups: { month: string; first: Date; visits: PatientAppointmentDto[] }[] = []
    for (const visit of visits) {
      const start = new Date(visit.appointmentTime)
      const month = keyOf(start).slice(0, 7)
      const last = groups.at(-1)
      if (last?.month === month) last.visits.push(visit)
      else groups.push({ month, first: start, visits: [visit] })
    }
    return groups
  }, [visits])

  return (
    <div className={styles.history}>
      {months.map((group) => {
        const label = fmt.monthYear(group.first)
        return (
          <section key={group.month} className={styles.monthGroup} aria-label={label}>
            {months.length > 1 && (
              <h3 className={styles.monthHeading} aria-hidden="true">
                {label}
              </h3>
            )}
            <ol className={styles.timeline}>
              {group.visits.map((visit) => (
                <HistoryEntry key={visit.appointmentId} visit={visit} patient={patient} reference={reference} now={now} />
              ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

function HistoryEntry({ visit, patient, reference, now }: { visit: PatientAppointmentDto; patient: PatientDetailsDto; reference: Reference | undefined; now: number }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const mark = useMark()
  const start = new Date(visit.appointmentTime)
  const status = visitStatus(visit, now)

  const setStatus = async (next: 'Completed' | 'NoShow') => {
    try {
      await mark.mutateAsync({ appointment: { appointmentId: visit.appointmentId, doctorId: visit.doctorId, patientId: patient.patientId }, status: next })
      toast.success(next === 'Completed' ? t.appointment.markedSeen(patient.name) : t.appointment.markedNoShow(patient.name))
    } catch (failure) {
      toast.error(t.appointment.markFailed, { description: describeError(failure) })
    }
  }

  return (
    <li className={styles.entry}>
      <span className={styles.entryWhen}>
        <time dateTime={visit.appointmentTime}>{fmt.dateOnly(keyOf(start))}</time>
        <span className={styles.entryTime}>{fmt.time(start)}</span>
      </span>
      <span className={styles.entryBody}>
        <DoctorLine visit={visit} reference={reference} />
        {visit.cancellationReason && <span className={styles.entryReason}>{t.patients.reason(visit.cancellationReason)}</span>}
      </span>
      <span className={styles.entryEnd}>
        <StatusTag status={status} size="sm" />
        {status === 'notMarked' && (
          <span className={styles.markActions}>
            {can.markVisits ? (
              <>
                <Button size="sm" variant="secondary" icon="check" onPress={() => void setStatus('Completed')} isDisabled={mark.isPending}>
                  {t.appointment.seen}
                </Button>
                <Button size="sm" variant="secondary" icon="ban" onPress={() => void setStatus('NoShow')} isDisabled={mark.isPending}>
                  {t.appointment.noShow}
                </Button>
              </>
            ) : (
              <>
                <LockedAction size="sm" icon="check">
                  {t.appointment.seen}
                </LockedAction>
                <LockedAction size="sm" icon="ban">
                  {t.appointment.noShow}
                </LockedAction>
              </>
            )}
          </span>
        )}
      </span>
    </li>
  )
}
