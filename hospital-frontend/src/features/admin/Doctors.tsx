import { useNavigate, useSearch } from '@tanstack/react-router'
import { Link } from 'react-aria-components'
import type { DoctorDto } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import type { DoctorsSearch, DoctorTab } from '../../app/search'
import { useCan } from '../../data/can'
import { useReference, type Reference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { todayKey } from '../../lib/calendar'
import { personName } from '../../lib/names'
import { matchesAll } from '../../lib/text'
import { scheduleWindow } from '../../lib/time'
import { LinkButton } from '../../ui/Button'
import { Segmented, Switch } from '../../ui/Choice'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { SearchField } from '../../ui/SearchField'
import { Select } from '../../ui/Select'
import { ZoneTile } from '../../ui/Signage'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import table from '../../ui/Table.module.css'
import { hoursOn } from '../reception/model'
import { DoctorSheet } from './DoctorSheet'
import { useDoctorStatusToggle } from './doctorStatus'
import { HoursAxis, HoursRuler } from './HoursRuler'
import styles from './Admin.module.css'

export function Doctors() {
  const { t } = useI18n()
  useDocumentTitle(t.nav.doctors)
  const search = useSearch({ from: '/app/admin/doctors' })
  const navigate = useNavigate({ from: '/admin/doctors' })
  const can = useCan()
  const reference = useReference()
  const data = reference.data
  const view = search.view ?? 'list'
  const q = search.q ?? ''
  const selected = data?.doctor(search.doctor)

  const setSearch = (patch: Partial<DoctorsSearch>, replace = false) =>
    void navigate({ to: '/admin/doctors', search: (previous) => ({ ...previous, ...patch }), replace })

  const doctors = data
    ? data.doctors.filter((doctor) => (!search.dept || doctor.departmentId === search.dept) && matchesAll(`${personName(doctor.name)} ${doctor.name}`, q))
    : []

  const addDoctor = can.manage ? (
    <LinkButton variant="primary" icon="userPlus" href={{ to: '/admin/doctors/new' }}>
      {t.doctors.add}
    </LinkButton>
  ) : (
    <LockedAction icon="userPlus">{t.doctors.add}</LockedAction>
  )

  return (
    <Page>
      <PageHeading title={t.nav.doctors} subtitle={t.doctors.subtitle} actions={addDoctor} />
      <div className={styles.toolbar}>
        <Segmented
          label={t.doctors.viewLabel}
          options={[
            { id: 'list', label: t.doctors.listView, icon: 'list' },
            { id: 'hours', label: t.doctors.hoursView, icon: 'ruler' },
          ]}
          value={view}
          onChange={(next) => setSearch({ view: next === 'list' ? undefined : next })}
        />
        <SearchField
          className={styles.toolbarSearch}
          label={t.doctors.filter}
          hideLabel
          placeholder={t.doctors.filter}
          value={q}
          onChange={(value) => setSearch({ q: value || undefined }, true)}
        />
        {data && (
          <Select
            className={styles.toolbarSelect}
            label={t.doctors.department}
            hideLabel
            options={[{ id: 0, label: t.doctors.allDepartments }, ...data.departments.map((department) => ({ id: department.id, label: department.name }))]}
            value={search.dept ?? 0}
            onChange={(id) => setSearch({ dept: id === 0 ? undefined : id })}
          />
        )}
      </div>

      {reference.isPending ? (
        <Skeleton lines={8} label={t.doctors.loading} />
      ) : reference.error || !data ? (
        <ErrorState message={describeError(reference.error)} onRetry={reference.refetch} />
      ) : data.doctors.length === 0 ? (
        <EmptyState icon="stethoscope" title={t.doctors.emptyTitle} action={can.manage ? addDoctor : undefined}>
          {t.doctors.emptyText}
        </EmptyState>
      ) : doctors.length === 0 ? (
        <EmptyState icon="search" title={t.doctors.noMatch} />
      ) : view === 'list' ? (
        <DoctorTable doctors={doctors} reference={data} search={search} />
      ) : (
        <HoursBoard doctors={doctors} reference={data} search={search} />
      )}

      {selected && data && (
        <DoctorSheet
          key={selected.doctorId}
          doctor={selected}
          reference={data}
          tab={search.tab ?? 'details'}
          onTab={(tab: DoctorTab) => setSearch({ tab: tab === 'details' ? undefined : tab }, true)}
          onClose={() => setSearch({ doctor: undefined, tab: undefined })}
        />
      )}
    </Page>
  )
}

function DoctorTable({ doctors, reference, search }: { doctors: DoctorDto[]; reference: Reference; search: DoctorsSearch }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const today = todayKey(useNow())
  const { toggle, pendingId } = useDoctorStatusToggle()
  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <caption className="visually-hidden">{t.doctors.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t.doctors.name}</th>
            <th scope="col">{t.doctors.department}</th>
            <th scope="col">{t.doctors.today}</th>
            <th scope="col">{t.doctors.bookable}</th>
          </tr>
        </thead>
        <tbody>
          {doctors.map((doctor) => {
            const zone = reference.zone(doctor.departmentId)
            const hours = hoursOn(reference.schedule(doctor.doctorId), today)
            const name = personName(doctor.name)
            return (
              <tr key={doctor.doctorId} className={table.row} data-current={search.doctor === doctor.doctorId || undefined}>
                <th scope="row" className={`${table.cell} ${table.primaryCell}`}>
                  <Link className={table.rowLink} href={{ to: '/admin/doctors', search: { ...search, doctor: doctor.doctorId, tab: undefined } }}>
                    {name}
                  </Link>
                </th>
                <td className={table.cell}>
                  <span className={styles.departmentCell}>
                    <ZoneTile code={zone.code} hue={zone.hue} />
                    <span className={table.hideSmall}>{reference.department(doctor.departmentId)?.name}</span>
                  </span>
                </td>
                <td className={`${table.cell} ${table.numeric}`}>
                  {hours.kind === 'working' ? (
                    `${hours.from}–${hours.to}`
                  ) : hours.kind === 'away' ? (
                    <span className={table.muted}>{t.doctors.awayUntil(fmt.dateOnly(hours.until))}</span>
                  ) : hours.kind === 'off' ? (
                    <span className={table.muted}>{t.doctors.offToday}</span>
                  ) : (
                    <span className={styles.attentionText}>{t.doctors.noHours}</span>
                  )}
                </td>
                <td className={table.cell}>
                  <span className={table.lift}>
                    {can.manage ? (
                      <Switch
                        isSelected={doctor.isActive}
                        isDisabled={pendingId === doctor.doctorId}
                        onChange={(next) => void toggle(doctor, next)}
                        aria-label={t.doctors.bookableFor(name)}
                      >
                        <span aria-hidden="true">{doctor.isActive ? t.doctors.yes : t.doctors.no}</span>
                      </Switch>
                    ) : (
                      <span className={table.muted}>{doctor.isActive ? t.doctors.yes : t.doctors.no}</span>
                    )}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function HoursBoard({ doctors, reference, search }: { doctors: DoctorDto[]; reference: Reference; search: DoctorsSearch }) {
  const { t, fmt } = useI18n()
  const groups = reference.departments
    .map((department) => ({ department, doctors: doctors.filter((doctor) => doctor.departmentId === department.id) }))
    .filter((group) => group.doctors.length > 0)
  return (
    <div className={styles.hoursBoard}>
      {groups.map(({ department, doctors: members }) => {
        const zone = reference.zone(department.id)
        return (
          <section key={department.id} className={styles.hoursGroup} aria-labelledby={`hours-${department.id}`}>
            <header className={styles.hoursHead}>
              <h2 id={`hours-${department.id}`} className={styles.hoursTitle}>
                <ZoneTile code={zone.code} hue={zone.hue} />
                {department.name}
              </h2>
              <HoursAxis />
            </header>
            <ul className={styles.hoursList}>
              {members.map((doctor) => {
                const schedule = reference.schedule(doctor.doctorId)
                const span = schedule ? scheduleWindow(schedule) : null
                const name = personName(doctor.name)
                return (
                  <li key={doctor.doctorId} className={styles.hoursRow} data-inactive={doctor.isActive ? undefined : true}>
                    <div className={styles.hoursWho}>
                      <Link className={styles.hoursLink} href={{ to: '/admin/doctors', search: { ...search, doctor: doctor.doctorId, tab: 'hours' } }}>
                        {name}
                      </Link>
                      <span className={styles.mutedText}>
                        {schedule ? `${fmt.workingDays(schedule.workingDays)} · ${t.doctors.minutes(schedule.slotDurationMin)}` : t.doctors.noHours}
                        {!doctor.isActive && ` · ${t.doctors.notBookable}`}
                      </span>
                    </div>
                    <HoursRuler
                      compact
                      startMinutes={span?.startMinutes ?? null}
                      endMinutes={span?.endMinutes ?? null}
                      breakStart={schedule?.breakStartMinute ?? null}
                      breakEnd={schedule?.breakEndMinute ?? null}
                      label={name}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
