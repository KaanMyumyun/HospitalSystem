import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ApiError,
  PossiblePatientMatchError,
  RequestTimeoutError,
  type AppointmentDto,
  type PatientMatchDto,
  type PatientSummaryDto,
} from '../../api/client'
import { windowQuery, weekQuery } from '../../data/appointments'
import { useCan } from '../../data/can'
import { useBook } from '../../data/mutations'
import { usePatient, usePatientLookup } from '../../data/patients'
import type { Reference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { addDays, dayOf, keyOf, mondayOf } from '../../lib/calendar'
import { toClinicIsoString } from '../../lib/clinicTime'
import { ageOn } from '../../lib/dates'
import { personName } from '../../lib/names'
import { groupByDay, mergeOpenings, openingsFor, type Opening, type PartOfDay } from '../../lib/openSlots'
import { formatPhone } from '../../lib/phone'
import { patientFieldProblems } from '../../lib/patientFields'
import { Button } from '../../ui/Button'
import { Segmented } from '../../ui/Choice'
import { ComboBox, ComboOption } from '../../ui/ComboBox'
import { DateField } from '../../ui/DateField'
import { LockedAction } from '../../ui/LockedAction'
import { Pictogram } from '../../ui/Pictogram'
import { Select } from '../../ui/Select'
import { ZoneTile } from '../../ui/Signage'
import { ErrorState, Skeleton } from '../../ui/States'
import { LeaveGuard, type LeavePlace } from '../../ui/LeaveGuard'
import { StepList, type Step } from '../../ui/StepList'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import { patientFieldMessages } from '../shared/patientFieldMessages'
import { instantOfSlotKey, lastDepartment, rememberDepartment, slotKeyAt } from './model'
import type { PendingSlot } from './Timetable'
import styles from './Reception.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

type PatientChoice =
  | { kind: 'existing'; patient: PatientSummaryDto }
  | { kind: 'new'; name: string; dateOfBirth: string; phone: string }

type NewDraft = { name: string; dateOfBirth: string | null; phone: string }

type Props = {
  reference: Reference
  now: number
  today: string
  book: string
  slotDoctorId?: number
  viewDoctorId?: number
  initialPatientId?: number
  onPickSlot: (key: string, doctorId: number) => void
  onPending: (pending: PendingSlot | null) => void
  onBooked: (appointmentId: number | undefined, doctorId: number, monday: string) => void
}

const perDay = 6
const daysShown = 5
const windowDays = 14

function sameSlot(appointment: AppointmentDto, start: Date) {
  return appointment.status !== 'Cancelled' && Math.abs(new Date(appointment.appointmentTime).getTime() - start.getTime()) < 60_000
}

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export function NewBooking({ reference, now, today, book, slotDoctorId, viewDoctorId, initialPatientId, onPickSlot, onPending, onBooked }: Props) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const client = useQueryClient()
  const booking = useBook()
  const initialPatient = usePatient(initialPatientId)

  const [chosen, setChosen] = useState<PatientChoice | null>(null)
  const [editing, setEditing] = useState<'patient' | 'when' | null>(null)
  const [mode, setMode] = useState<'search' | 'new'>('search')
  const [term, setTerm] = useState('')
  const [draft, setDraft] = useState<NewDraft>({ name: '', dateOfBirth: null, phone: '' })
  const [draftErrors, setDraftErrors] = useState<{ name?: string; dateOfBirth?: string; phone?: string }>({})
  const [matches, setMatches] = useState<PatientMatchDto[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const preset: PatientChoice | null = initialPatient.data
    ? {
        kind: 'existing',
        patient: {
          patientId: initialPatient.data.patientId,
          name: initialPatient.data.name,
          dateOfBirth: initialPatient.data.dateOfBirth,
          phoneNumber: initialPatient.data.phoneNumber,
        },
      }
    : null
  const patient = chosen ?? preset

  const slot = book !== 'new' && slotDoctorId !== undefined ? { doctorId: slotDoctorId, start: instantOfSlotKey(book) } : null
  const slotIsOpen = slot !== null && slot.start.getTime() > now

  const patientDone = patient !== null && editing !== 'patient'
  const whenDone = slot !== null && slotIsOpen && editing !== 'when'
  const current = !whenDone ? 'when' : !patientDone ? 'patient' : matches ? 'match' : 'confirm'

  const patientName = patient ? (patient.kind === 'existing' ? patient.patient.name : patient.name) : ''
  const typed = chosen !== null || term.trim() !== '' || draft.name.trim() !== '' || draft.phone.trim() !== '' || draft.dateOfBirth !== null

  const submit = async (extra: { patientId?: number; createNewPatient?: boolean } = {}, nameShown = patientName) => {
    if (!patient || !slot) return
    const { start, doctorId } = slot
    const details =
      patient.kind === 'existing'
        ? { patientName: patient.patient.name, phoneNumber: patient.patient.phoneNumber, dateOfBirth: patient.patient.dateOfBirth, patientId: patient.patient.patientId }
        : { patientName: patient.name.trim(), phoneNumber: patient.phone.trim(), dateOfBirth: patient.dateOfBirth }
    const monday = mondayOf(keyOf(start))
    const when = `${fmt.mediumDate(start)}, ${fmt.time(start)}`
    setError(null)
    setNotice(null)
    setSubmitting(true)
    onPending({ slotKey: slotKeyAt(start), doctorId, patientName: nameShown })
    const finish = async () => {
      const list = await client.fetchQuery({ ...weekQuery(doctorId, monday), staleTime: 0 })
      const created = list.find((item) => sameSlot(item, start))
      toast.success(t.booking.booked(nameShown, when))
      setMatches(null)
      onBooked(created?.appointmentId, doctorId, monday)
    }
    try {
      await booking.mutateAsync({ doctorId, appointmentTime: toClinicIsoString(start), ...details, ...extra })
      await finish()
    } catch (failure) {
      onPending(null)
      if (failure instanceof PossiblePatientMatchError) {
        setMatches(failure.matches)
        return
      }
      if ((failure instanceof ApiError && failure.status === 409) || failure instanceof RequestTimeoutError) {
        try {
          const list = await client.fetchQuery({ ...weekQuery(doctorId, monday), staleTime: 0 })
          const there = list.find((item) => sameSlot(item, start))
          if (there && there.patientName === details.patientName && failure instanceof RequestTimeoutError) {
            toast.success(t.booking.booked(nameShown, when))
            onBooked(there.appointmentId, doctorId, monday)
            return
          }
          if (there) {
            setNotice(t.booking.slotTaken(when))
            setEditing('when')
            return
          }
        } catch {
          setError(describeError(failure))
          return
        }
      }
      setError(describeError(failure))
    } finally {
      setSubmitting(false)
    }
  }

  const whenStep: Step = {
    id: 'when',
    title: t.booking.whenStep,
    state: current === 'when' ? 'current' : whenDone ? 'done' : 'upcoming',
    summary: slot ? <SlotSummary reference={reference} doctorId={slot.doctorId} start={slot.start} /> : null,
    onChange: () => {
      setEditing('when')
      setMatches(null)
    },
    changeLabel: t.booking.changeWhen,
    content: (
      <>
        {notice && (
          <p className={styles.notice} role="alert">
            <Pictogram name="alert" />
            {notice}
          </p>
        )}
        {slot && !slotIsOpen && <p className={styles.notice}>{t.booking.slotPassed}</p>}
        <WhenStep
          reference={reference}
          now={now}
          today={today}
          preferredDoctorId={slotDoctorId ?? viewDoctorId}
          onPick={(opening) => {
            setEditing(null)
            setNotice(null)
            onPickSlot(slotKeyAt(opening.start), opening.doctorId)
          }}
        />
      </>
    ),
  }

  const patientStep: Step = {
    id: 'patient',
    title: t.booking.patientStep,
    state: current === 'patient' ? 'current' : patientDone ? 'done' : 'upcoming',
    summary: patient ? <PatientSummary patient={patient} /> : null,
    onChange: () => {
      setEditing('patient')
      setMatches(null)
    },
    changeLabel: t.booking.changePatient,
    content: (
      <PatientStep
        mode={mode}
        setMode={setMode}
        term={term}
        setTerm={setTerm}
        draft={draft}
        setDraft={setDraft}
        errors={draftErrors}
        today={today}
        onPick={(picked) => {
          setChosen({ kind: 'existing', patient: picked })
          setEditing(null)
          setMatches(null)
          setError(null)
        }}
        onNew={() => {
          const found = patientFieldMessages(patientFieldProblems(draft, today), t)
          setDraftErrors(found)
          if (Object.keys(found).length > 0 || !draft.dateOfBirth) return
          setChosen({ kind: 'new', name: draft.name.trim(), dateOfBirth: draft.dateOfBirth, phone: draft.phone.trim() })
          setEditing(null)
          setMatches(null)
          setError(null)
        }}
      />
    ),
  }

  const confirmStep: Step = {
    id: 'confirm',
    title: matches ? t.booking.matchStep : t.booking.confirmStep,
    state: current === 'confirm' || current === 'match' ? 'current' : 'upcoming',
    content:
      current === 'match' && matches ? (
        <div className={styles.matchStep}>
          <p className={styles.matchLead}>{t.booking.matchLead}</p>
          <ul className={styles.matchList}>
            {matches.map((match) => (
              <li key={match.patientId} className={styles.matchItem}>
                <div className={styles.matchText}>
                  <span className={styles.matchName}>{match.name}</span>
                  <span className={styles.matchMeta}>
                    {fmt.dateOnly(match.dateOfBirth)} · <span className={styles.nowrap}>{formatPhone(match.phoneNumber)}</span>
                  </span>
                </div>
                <Button size="sm" variant="secondary" onPress={() => void submit({ patientId: match.patientId }, match.name)} isDisabled={submitting}>
                  {t.booking.useThisPatient}
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="primary" onPress={() => void submit({ createNewPatient: true })} isPending={submitting}>
            {t.booking.createNewPatient}
          </Button>
        </div>
      ) : slot ? (
        <div className={styles.confirmStep}>
          {error && (
            <p className={styles.inlineError} role="alert">
              <Pictogram name="alert" />
              {error}
            </p>
          )}
          {can.book ? (
            <Button variant="primary" size="lg" stretch icon="check" onPress={() => void submit()} isPending={submitting}>
              {t.booking.book(fmt.time(slot.start))}
            </Button>
          ) : (
            <LockedAction icon="check" size="lg" stretch>
              {t.booking.book(fmt.time(slot.start))}
            </LockedAction>
          )}
          <p className={styles.confirmHint}>{t.booking.confirmHint}</p>
        </div>
      ) : null,
  }

  const steps = initialPatientId !== undefined ? [patientStep, whenStep, confirmStep] : [whenStep, patientStep, confirmStep]

  return (
    <div className={styles.booking}>
      {initialPatientId !== undefined && initialPatient.isPending && !chosen ? <Skeleton lines={2} /> : <StepList steps={steps} label={t.booking.steps} />}
      <LeaveGuard when={typed && !submitting} stays={staysInBooking} title={t.booking.leaveTitle} actionLabel={t.booking.leaveAction}>
        <p>{t.booking.leaveText}</p>
      </LeaveGuard>
    </div>
  )
}

function staysInBooking(current: LeavePlace, next: LeavePlace) {
  return current.pathname === next.pathname && next.search.book !== undefined
}

function PatientSummary({ patient }: { patient: PatientChoice }) {
  const { t, fmt } = useI18n()
  if (patient.kind === 'existing') {
    return (
      <span>
        <strong>{patient.patient.name}</strong> · {fmt.dateOnly(patient.patient.dateOfBirth)} · <span className={styles.nowrap}>{formatPhone(patient.patient.phoneNumber)}</span>
      </span>
    )
  }
  return (
    <span>
      <strong>{patient.name}</strong> · {fmt.dateOnly(patient.dateOfBirth)} · <span className={styles.nowrap}>{formatPhone(patient.phone)}</span> · <span className={styles.newTag}>{t.booking.newPatientTag}</span>
    </span>
  )
}

function SlotSummary({ reference, doctorId, start }: { reference: Reference; doctorId: number; start: Date }) {
  const { fmt } = useI18n()
  const doctor = reference.doctor(doctorId)
  const zone = reference.zone(doctor?.departmentId)
  return (
    <span className={styles.slotSummary}>
      <strong>
        {fmt.mediumDate(start)}, {fmt.time(start)}
      </strong>
      <span>· {doctor ? personName(doctor.name) : ''}</span>
      <ZoneTile code={zone.code} hue={zone.hue} size="sm" />
    </span>
  )
}

type PatientStepProps = {
  mode: 'search' | 'new'
  setMode: (mode: 'search' | 'new') => void
  term: string
  setTerm: (term: string) => void
  draft: NewDraft
  setDraft: (draft: NewDraft) => void
  errors: { name?: string; dateOfBirth?: string; phone?: string }
  today: string
  onPick: (patient: PatientSummaryDto) => void
  onNew: () => void
}

function PatientStep({ mode, setMode, term, setTerm, draft, setDraft, errors, today, onPick, onNew }: PatientStepProps) {
  const { t, fmt } = useI18n()
  const debounced = useDebounced(term, 300)
  const searchInput = useRef<HTMLInputElement>(null)
  const lookup = usePatientLookup(debounced, 8)
  const results = useMemo(() => lookup.data?.items ?? [], [lookup.data])
  const byId = useMemo(() => new Map(results.map((item) => [String(item.patientId), item])), [results])
  const [formRef, focusInvalid] = useInvalidFocus<HTMLDivElement>()
  const startNew = () => {
    const looksLikeName = /\p{L}/u.test(term) && !/\d/.test(term)
    setDraft({ ...draft, name: draft.name || (looksLikeName ? term.trim() : ''), phone: draft.phone || (/\d/.test(term) ? term.trim() : '') })
    setMode('new')
  }

  if (mode === 'new') {
    return (
      <div ref={formRef} className={styles.stepForm}>
        <TextField label={t.booking.fullName} value={draft.name} onChange={(name) => setDraft({ ...draft, name })} errorMessage={errors.name} isRequired autoComplete="off" />
        <DateField
          label={t.booking.dateOfBirth}
          value={draft.dateOfBirth}
          onChange={(dateOfBirth) => setDraft({ ...draft, dateOfBirth })}
          errorMessage={errors.dateOfBirth}
          max={today}
          isRequired
        />
        <TextField
          label={t.booking.phone}
          value={draft.phone}
          onChange={(phone) => setDraft({ ...draft, phone })}
          errorMessage={errors.phone}
          inputMode="tel"
          type="tel"
          isRequired
          autoComplete="off"
        />
        <div className={styles.stepActions}>
          <Button variant="tertiary" icon="search" onPress={() => setMode('search')}>
            {t.booking.searchInstead}
          </Button>
          <Button
            variant="primary"
            iconAfter="arrowRight"
            onPress={() => {
              onNew()
              focusInvalid()
            }}
          >
            {t.booking.continue}
          </Button>
        </div>
      </div>
    )
  }

  const searching = term.trim().length > 0 && (debounced !== term || lookup.isFetching)
  return (
    <div className={styles.stepForm}>
      <ComboBox<PatientSummaryDto>
        label={t.booking.patient}
        placeholder={t.booking.patientPlaceholder}
        description={t.booking.patientHint}
        icon="search"
        inputRef={searchInput}
        inputValue={term}
        onInputChange={setTerm}
        value={null}
        allowsCustomValue
        onChange={(key) => {
          if (key === null) return
          if (key === 'new') {
            startNew()
            return
          }
          const found = byId.get(String(key))
          if (found) onPick(found)
        }}
        items={results}
        allowsEmptyCollection
        isLoading={searching}
        emptyText={term.trim().length < 2 ? t.booking.typeToSearch : searching ? t.common.loading : t.booking.noMatches}
        showButton={false}
      >
        {(item) => (
          <ComboOption
            id={String(item.patientId)}
            textValue={item.name}
            label={item.name}
            description={`${fmt.dateOnly(item.dateOfBirth)} · ${t.booking.age(ageOn(item.dateOfBirth, today))} · ${formatPhone(item.phoneNumber)}`}
            icon="person"
          />
        )}
      </ComboBox>
      <div className={styles.stepActions} data-align="start">
        <Button variant="secondary" icon="userPlus" onPress={startNew}>
          {t.booking.newPatient}
        </Button>
      </div>
    </div>
  )
}

type WhenStepProps = {
  reference: Reference
  now: number
  today: string
  preferredDoctorId?: number
  onPick: (opening: Opening) => void
}

function WhenStep({ reference, now, today, preferredDoctorId, onPick }: WhenStepProps) {
  const { t, fmt } = useI18n()
  const client = useQueryClient()
  const can = useCan()
  const preferredDepartment = lastDepartment() ?? reference.doctor(preferredDoctorId)?.departmentId ?? reference.departments.find((item) => item.isActive)?.id
  const [departmentId, setDepartmentId] = useState<number | undefined>(preferredDepartment)
  const [doctorFilter, setDoctorFilter] = useState<number | 'any'>('any')
  const [part, setPart] = useState<PartOfDay>('any')
  const [chunks, setChunks] = useState(1)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const doctors = reference.doctors.filter((doctor) => doctor.departmentId === departmentId && doctor.isActive && reference.schedule(doctor.doctorId))
  const chosenDoctors = doctorFilter === 'any' ? doctors : doctors.filter((doctor) => doctor.doctorId === doctorFilter)
  const start = mondayOf(today)
  const pairs = chosenDoctors.flatMap((doctor) => Array.from({ length: chunks }, (_, index) => ({ doctorId: doctor.doctorId, from: addDays(start, index * windowDays) })))
  const windows = useQueries({
    queries: pairs.map((pair) => ({ ...windowQuery(client, pair.doctorId, pair.from, windowDays), enabled: can.readAppointments })),
  })

  const loading = windows.some((query) => query.isPending)
  const failed = windows.find((query) => query.error)?.error
  const lists: Opening[][] = []
  pairs.forEach((pair, index) => {
    const schedule = reference.schedule(pair.doctorId)
    const appointments = windows[index]?.data
    if (schedule && appointments) lists.push(openingsFor(schedule, appointments, pair.from, windowDays, now))
  })
  const openings = groupByDay(mergeOpenings(lists, part)).slice(0, daysShown)

  const zone = reference.zone(departmentId)
  return (
    <div className={styles.stepForm}>
      <div className={styles.filters}>
        <Select
          label={t.booking.department}
          value={departmentId ?? null}
          onChange={(id) => {
            setDepartmentId(id)
            setDoctorFilter('any')
            setExpanded(new Set())
            rememberDepartment(id)
          }}
          options={reference.departments.filter((item) => item.isActive).map((item) => ({ id: item.id, label: `${reference.zone(item.id).code} · ${item.name}` }))}
        />
        <Select<number | 'any'>
          label={t.booking.doctor}
          value={doctorFilter}
          onChange={(id) => setDoctorFilter(id)}
          options={[{ id: 'any', label: t.booking.anyDoctor }, ...doctors.map((doctor) => ({ id: doctor.doctorId, label: personName(doctor.name) }))]}
        />
        <div className={styles.partOfDay}>
          <span className={styles.filterLabel} aria-hidden="true">
            {t.booking.partOfDay}
          </span>
          <Segmented
            label={t.booking.partOfDay}
            size="sm"
            value={part}
            onChange={setPart}
            options={[
              { id: 'any', label: t.booking.anyTime },
              { id: 'morning', label: t.booking.morning },
              { id: 'afternoon', label: t.booking.afternoon },
            ]}
          />
        </div>
      </div>

      <section className={styles.openings} aria-label={t.booking.earliest} aria-busy={loading || undefined}>
        <h4 className={styles.openingsTitle}>
          <ZoneTile code={zone.code} hue={zone.hue} size="sm" />
          {t.booking.earliest}
        </h4>
        {doctors.length === 0 ? (
          <p className={styles.muted}>{t.booking.noDoctorsInDepartment}</p>
        ) : failed && openings.length === 0 ? (
          <ErrorState compact message={describeError(failed)} onRetry={() => windows.forEach((query) => void query.refetch())} />
        ) : loading && openings.length === 0 ? (
          <Skeleton lines={3} />
        ) : openings.length === 0 ? (
          <p className={styles.muted}>{t.booking.noOpenings(chunks * windowDays)}</p>
        ) : (
          <ol className={styles.openingDays}>
            {openings.map((day) => {
              const all = expanded.has(day.dateKey)
              const shown = all ? day.openings : day.openings.slice(0, perDay)
              const date = day.openings[0]?.start ?? dayOf(day.dateKey)
              return (
                <li key={day.dateKey} className={styles.openingDay}>
                  <h5 className={styles.openingDate}>
                    {[fmt.relativeDay(date, now), fmt.mediumDate(date)].filter(Boolean).join(' · ')}
                  </h5>
                  <div className={styles.openingTimes}>
                    {shown.map((opening) => {
                      const doctor = reference.doctor(opening.doctorId)
                      const name = doctor ? personName(doctor.name) : ''
                      return (
                        <Button
                          key={`${opening.doctorId}-${opening.start.getTime()}`}
                          size="sm"
                          variant="secondary"
                          className={styles.openingButton}
                          onPress={() => onPick(opening)}
                        >
                          <span className={styles.openingTime}>{fmt.time(opening.start)}</span>
                          {doctorFilter === 'any' && chosenDoctors.length > 1 && (
                            <>
                              {' '}
                              <span className={styles.openingDoctor}>{name.split(' ').slice(-1)[0]}</span>
                            </>
                          )}
                          <span className="visually-hidden">, {t.booking.openingWith(fmt.mediumDate(opening.start), name)}</span>
                        </Button>
                      )
                    })}
                    {!all && day.openings.length > perDay && (
                      <Button size="sm" variant="tertiary" onPress={() => setExpanded(new Set([...expanded, day.dateKey]))}>
                        {t.booking.moreTimes(day.openings.length - perDay)}
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
        {doctors.length > 0 && !loading && chunks < 3 && (
          <Button variant="tertiary" iconAfter="chevronDown" onPress={() => setChunks(chunks + 1)}>
            {t.booking.laterDates}
          </Button>
        )}
      </section>
    </div>
  )
}
