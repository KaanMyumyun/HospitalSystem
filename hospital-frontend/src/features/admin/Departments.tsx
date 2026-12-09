import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useId, useState } from 'react'
import type { DepartmentDto } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useCan } from '../../data/can'
import { useCreateDepartment, useDepartmentStatus } from '../../data/mutations'
import { useReference, type Reference } from '../../data/reference'
import { withStrandingCheck } from '../../data/stranding'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { departmentNameProblem } from '../../lib/departmentName'
import { personName } from '../../lib/names'
import { departmentNameMessage } from './departmentNameMessage'
import { sortDays } from './scheduleDraft'
import { matchesAll } from '../../lib/text'
import { clockLabel, scheduleWindow } from '../../lib/time'
import { Button, TextLink } from '../../ui/Button'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pictogram } from '../../ui/Pictogram'
import { SearchField } from '../../ui/SearchField'
import { SideSheet } from '../../ui/SideSheet'
import { ZoneTile } from '../../ui/Signage'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import styles from './Admin.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

const shownDoctors = 5

function combinedHours(reference: Reference, departmentId: number) {
  const schedules = reference.doctors
    .filter((doctor) => doctor.departmentId === departmentId && doctor.isActive)
    .map((doctor) => reference.schedule(doctor.doctorId))
    .filter((schedule) => schedule !== undefined)
  if (schedules.length === 0) return null
  const windows = schedules.map(scheduleWindow)
  return {
    start: Math.min(...windows.map((span) => span.startMinutes)),
    end: Math.max(...windows.map((span) => span.endMinutes)),
    days: sortDays([...new Set(schedules.flatMap((schedule) => schedule.workingDays))]),
  }
}

export function Departments() {
  const { t } = useI18n()
  useDocumentTitle(t.nav.departments)
  const search = useSearch({ from: '/app/admin/departments' })
  const navigate = useNavigate({ from: '/admin/departments' })
  const can = useCan()
  const reference = useReference()
  const [creating, setCreating] = useState(false)
  const data = reference.data
  const q = search.q ?? ''
  const list = data ? data.departments.filter((department) => matchesAll(department.name, q)) : []

  useEffect(() => {
    if (!search.department || !data) return
    document.getElementById(`department-${search.department}`)?.scrollIntoView({ block: 'center' })
  }, [search.department, data])

  const newDepartment = can.manage ? (
    <Button variant="primary" icon="plus" onPress={() => setCreating(true)}>
      {t.departments.add}
    </Button>
  ) : (
    <LockedAction icon="plus">{t.departments.add}</LockedAction>
  )

  return (
    <Page>
      <PageHeading title={t.nav.departments} subtitle={t.departments.subtitle} actions={newDepartment} />
      {data && data.departments.length > 6 && (
        <div className={styles.toolbar}>
          <SearchField
            className={styles.toolbarSearch}
            label={t.departments.filter}
            value={q}
            onChange={(value) =>
              void navigate({ to: '/admin/departments', search: (previous) => ({ ...previous, q: value || undefined }), replace: true })
            }
          />
        </div>
      )}
      {reference.isPending ? (
        <Skeleton lines={6} label={t.departments.loading} />
      ) : reference.error || !data ? (
        <ErrorState message={describeError(reference.error)} onRetry={reference.refetch} />
      ) : data.departments.length === 0 ? (
        <EmptyState icon="building" title={t.departments.emptyTitle} action={can.manage ? newDepartment : undefined}>
          {t.departments.emptyText}
        </EmptyState>
      ) : list.length === 0 ? (
        <EmptyState icon="search" title={t.departments.noMatch(q)} />
      ) : (
        <ul className={styles.zoneCards}>
          {list.map((department) => (
            <DepartmentCard key={department.id} department={department} reference={data} current={search.department === department.id} />
          ))}
        </ul>
      )}
      {creating && <NewDepartmentSheet onClose={() => setCreating(false)} />}
    </Page>
  )
}

function DepartmentCard({ department, reference, current }: { department: DepartmentDto; reference: Reference; current: boolean }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const status = useDepartmentStatus()
  const zone = reference.zone(department.id)
  const doctors = reference.doctors.filter((doctor) => doctor.departmentId === department.id)
  const active = doctors.filter((doctor) => doctor.isActive)
  const hours = combinedHours(reference, department.id)
  const titleId = useId()

  const setActive = async (isActive: boolean) => {
    try {
      const result = await withStrandingCheck((cancel) => status.mutateAsync({ departmentId: department.id, isActive, cancel }), {
        title: t.departments.closeAffectedTitle(department.name),
        keepLabel: t.departments.keepOpen,
      })
      if (result === null) return
      if (isActive) toast.success(t.departments.reopened(department.name))
      else
        toast.success(t.departments.closed(department.name), {
          action: { label: t.common.undo, onAction: () => void setActive(true) },
        })
    } catch (failure) {
      toast.error(isActive ? t.departments.reopenFailed : t.departments.closeFailed, { description: describeError(failure) })
    }
  }

  return (
    <li
      id={`department-${department.id}`}
      className={styles.zoneCard}
      data-hue={department.isActive ? zone.hue : 0}
      data-current={current || undefined}
      aria-labelledby={titleId}
    >
      <header className={styles.zoneBand}>
        <ZoneTile code={zone.code} hue={department.isActive ? zone.hue : 0} size="lg" className={styles.zoneBandTile} />
        <h2 className={styles.zoneTitle} id={titleId}>
          {department.name}
        </h2>
        {!department.isActive && <span className={styles.closedTag}>{t.departments.closedTag}</span>}
      </header>
      <div className={styles.zoneBody}>
        <dl className={styles.zoneFacts}>
          <div>
            <dt>{t.departments.hours}</dt>
            <dd>
              {hours ? (
                <>
                  <span className={styles.factNumber}>
                    {clockLabel(hours.start)}–{clockLabel(hours.end)}
                  </span>{' '}
                  · {fmt.workingDays(hours.days)}
                </>
              ) : (
                <span className={styles.mutedText}>{t.departments.noHours}</span>
              )}
            </dd>
          </div>
          <div>
            <dt>{t.departments.doctors}</dt>
            <dd>{active.length === 0 ? <span className={styles.attentionText}>{t.departments.noDoctors}</span> : t.departments.doctorCount(active.length)}</dd>
          </div>
        </dl>
        {doctors.length > 0 && (
          <ul className={styles.zoneDoctors} aria-label={t.departments.doctorsIn(department.name)}>
            {doctors.slice(0, shownDoctors).map((doctor) => (
              <li key={doctor.doctorId} data-inactive={doctor.isActive ? undefined : true}>
                <TextLink href={{ to: '/admin/doctors', search: { doctor: doctor.doctorId } }}>{personName(doctor.name)}</TextLink>
                {!doctor.isActive && <span className={styles.mutedText}> · {t.doctors.notBookable}</span>}
              </li>
            ))}
            {doctors.length > shownDoctors && (
              <li>
                <TextLink href={{ to: '/admin/doctors', search: { dept: department.id } }}>{t.departments.moreDoctors(doctors.length - shownDoctors)}</TextLink>
              </li>
            )}
          </ul>
        )}
      </div>
      <footer className={styles.zoneFooter}>
        {can.manage ? (
          department.isActive ? (
            <Button size="sm" variant="secondary" icon="door" onPress={() => void setActive(false)} isPending={status.isPending}>
              {t.departments.close}
            </Button>
          ) : (
            <Button size="sm" variant="secondary" icon="door" onPress={() => void setActive(true)} isPending={status.isPending}>
              {t.departments.reopen}
            </Button>
          )
        ) : (
          <LockedAction size="sm" icon="door">
            {department.isActive ? t.departments.close : t.departments.reopen}
          </LockedAction>
        )}
        {!department.isActive && (
          <span className={styles.zoneNote}>
            <Pictogram name="info" size={16} />
            {t.departments.closedNote}
          </span>
        )}
      </footer>
    </li>
  )
}

function NewDepartmentSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const formId = useId()
  const create = useCreateDepartment()
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()

  const save = async () => {
    const trimmed = name.trim()
    const found = departmentNameProblem(trimmed)
    if (found) {
      setProblem(departmentNameMessage(found, t))
      focusInvalid()
      return
    }
    setProblem(null)
    try {
      await create.mutateAsync(trimmed)
      toast.success(t.departments.created(trimmed))
      onClose()
    } catch (failure) {
      setProblem(describeError(failure))
    }
  }

  return (
    <SideSheet
      isOpen
      onClose={onClose}
      title={t.departments.newTitle}
      dirty={name.trim() !== '' && !create.isPending}
      footer={
        <>
          <Button variant="secondary" onPress={onClose} isDisabled={create.isPending}>
            {t.common.close}
          </Button>
          <Button variant="primary" icon="check" type="submit" form={formId} isPending={create.isPending}>
            {t.departments.create}
          </Button>
        </>
      }
    >
      <form
        ref={formRef}
        id={formId}
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <TextField label={t.departments.name} description={t.departments.nameHint} value={name} onChange={setName} errorMessage={problem} maxLength={100} isRequired />
      </form>
    </SideSheet>
  )
}
