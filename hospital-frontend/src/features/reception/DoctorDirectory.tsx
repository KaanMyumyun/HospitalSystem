import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-aria-components'
import { weekQuery } from '../../data/appointments'
import type { Reference } from '../../data/reference'
import { useI18n } from '../../i18n/useI18n'
import { personName } from '../../lib/names'
import { matchesAll } from '../../lib/text'
import { SearchField } from '../../ui/SearchField'
import { ZoneTile } from '../../ui/Signage'
import { hoursOn } from './model'
import styles from './Reception.module.css'

type Props = { reference: Reference; selectedId?: number; todayKey: string; monday: string }

export function DoctorDirectory({ reference, selectedId, todayKey, monday }: Props) {
  const { t, fmt } = useI18n()
  const client = useQueryClient()
  const [filter, setFilter] = useState('')
  const hoverTimer = useRef<number | undefined>(undefined)

  const groups = useMemo(() => {
    const term = filter.trim()
    return reference.departments
      .map((department) => ({
        department,
        doctors: reference.doctors.filter(
          (doctor) =>
            doctor.departmentId === department.id &&
            (!term || matchesAll(`${personName(doctor.name)} ${doctor.name} ${department.name} ${reference.zone(department.id).code}`, term)),
        ),
      }))
      .filter((group) => group.doctors.length > 0)
  }, [reference, filter])

  const describe = (doctorId: number, isActive: boolean) => {
    if (!isActive) return t.reception.notBookable
    const hours = hoursOn(reference.schedule(doctorId), todayKey)
    if (hours.kind === 'working') return t.reception.todayHours(hours.from, hours.to)
    if (hours.kind === 'away') return t.reception.awayUntil(fmt.dateOnly(hours.until))
    if (hours.kind === 'off') return t.reception.offToday
    return t.reception.noHours
  }

  return (
    <nav className={styles.directory} aria-label={t.reception.doctors}>
      <div className={styles.directoryFilter}>
        <SearchField label={t.reception.filterDoctors} hideLabel placeholder={t.reception.filterDoctors} value={filter} onChange={setFilter} />
      </div>
      <div className={styles.directoryGroups}>
        {groups.length === 0 && <p className={styles.directoryEmpty}>{t.reception.noDoctorsMatch}</p>}
        {groups.map(({ department, doctors }) => {
          const zone = reference.zone(department.id)
          return (
            <section key={department.id} className={styles.zoneGroup} aria-label={department.name}>
              <h3 className={styles.zoneHead}>
                <ZoneTile code={zone.code} hue={zone.hue} />
                <span className={styles.zoneName}>{department.name}</span>
              </h3>
              <ul className={styles.doctorList} data-long={doctors.length > 7 || undefined}>
                {doctors.map((doctor) => {
                  const current = doctor.doctorId === selectedId
                  return (
                    <li key={doctor.doctorId}>
                      <Link
                        href={{
                          from: '/reception',
                          to: '/reception',
                          search: (previous) => ({ ...previous, doctor: doctor.doctorId, view: undefined, appt: undefined, book: previous.book === 'new' ? 'new' : undefined }),
                        }}
                        className={styles.doctorLink}
                        aria-current={current ? 'page' : undefined}
                        data-inactive={!doctor.isActive || undefined}
                        onHoverStart={() => {
                          window.clearTimeout(hoverTimer.current)
                          hoverTimer.current = window.setTimeout(() => void client.prefetchQuery(weekQuery(doctor.doctorId, monday)), 150)
                        }}
                        onHoverEnd={() => window.clearTimeout(hoverTimer.current)}
                      >
                        <span className={styles.doctorName}>{personName(doctor.name)}</span>
                        <span className={styles.doctorHours}>{describe(doctor.doctorId, doctor.isActive)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </nav>
  )
}
