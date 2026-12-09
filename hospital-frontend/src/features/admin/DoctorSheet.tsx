import { useState } from 'react'
import type { DoctorDto, ScheduleDto } from '../../api/client'
import type { DoctorTab } from '../../app/search'
import { useCan } from '../../data/can'
import { useChangeSchedule, useCreateSchedule, useDoctorDepartment } from '../../data/mutations'
import type { Reference } from '../../data/reference'
import { withStrandingCheck } from '../../data/stranding'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { personName } from '../../lib/names'
import { scheduleProblems, type ScheduleDraft, type ScheduleProblems } from '../../lib/scheduleRules'
import { Button } from '../../ui/Button'
import { Switch } from '../../ui/Choice'
import { LockedAction } from '../../ui/LockedAction'
import { Pictogram } from '../../ui/Pictogram'
import { Select } from '../../ui/Select'
import { SideSheet } from '../../ui/SideSheet'
import { ZoneTile } from '../../ui/Signage'
import { Tab, TabList, TabPanel, Tabs } from '../../ui/Tabs'
import { toast } from '../../ui/toastQueue'
import { useDoctorStatusToggle } from './doctorStatus'
import { ResetPasswordDialog } from './ResetPasswordDialog'
import { ScheduleEditor } from './ScheduleEditor'
import { draftOf, inputOf, sameDraft } from './scheduleDraft'
import { TimeOffPanel } from './TimeOffPanel'
import styles from './Admin.module.css'

type Props = {
  doctor: DoctorDto
  reference: Reference
  tab: DoctorTab
  onTab: (tab: DoctorTab) => void
  onClose: () => void
}

export function DoctorSheet({ doctor, reference, tab, onTab, onClose }: Props) {
  const { t } = useI18n()
  const schedule = reference.schedule(doctor.doctorId)
  const zone = reference.zone(doctor.departmentId)
  const department = reference.department(doctor.departmentId)
  const name = personName(doctor.name)
  const [draft, setDraft] = useState<ScheduleDraft>(() => draftOf(schedule))
  const [savedFrom, setSavedFrom] = useState(schedule)
  if (savedFrom !== schedule) {
    setSavedFrom(schedule)
    if (sameDraft(draft, draftOf(savedFrom))) setDraft(draftOf(schedule))
  }
  const hoursDirty = !sameDraft(draft, draftOf(schedule))

  return (
    <SideSheet
      isOpen
      onClose={onClose}
      size="wide"
      dirty={hoursDirty}
      eyebrow={
        <span className={styles.sheetZone}>
          <ZoneTile code={zone.code} hue={zone.hue} size="sm" />
          {department?.name}
        </span>
      }
      title={name}
    >
      <Tabs selectedKey={tab} onSelectionChange={(key) => onTab(key as DoctorTab)}>
        <TabList label={t.doctors.sheetTabs}>
          <Tab id="details">{t.doctors.tabDetails}</Tab>
          <Tab id="hours">
            {t.doctors.tabHours}
            {hoursDirty && <span className={styles.dirtyDot} aria-label={t.doctors.unsaved} role="img" />}
          </Tab>
          <Tab id="time-off">{t.doctors.tabTimeOff}</Tab>
        </TabList>
        <TabPanel id="details">
          <DetailsTab doctor={doctor} reference={reference} />
        </TabPanel>
        <TabPanel id="hours">
          <HoursTab doctor={doctor} schedule={schedule} draft={draft} setDraft={setDraft} dirty={hoursDirty} />
        </TabPanel>
        <TabPanel id="time-off">
          {schedule ? (
            <TimeOffPanel schedule={schedule} doctorName={name} />
          ) : (
            <div className={styles.needsHours}>
              <p>{t.doctors.timeOffNeedsHours}</p>
              <Button variant="secondary" icon="clock" onPress={() => onTab('hours')}>
                {t.doctors.setHours}
              </Button>
            </div>
          )}
        </TabPanel>
      </Tabs>
    </SideSheet>
  )
}

function DetailsTab({ doctor, reference }: { doctor: DoctorDto; reference: Reference }) {
  const { t } = useI18n()
  const can = useCan()
  const move = useDoctorDepartment()
  const { toggle, pendingId } = useDoctorStatusToggle()
  const [departmentId, setDepartmentId] = useState(doctor.departmentId)
  const [resetting, setResetting] = useState(false)
  const name = personName(doctor.name)
  const options = reference.departments
    .filter((department) => department.isActive || department.id === doctor.departmentId)
    .map((department) => ({ id: department.id, label: department.name, description: reference.zone(department.id).code }))

  const saveDepartment = async () => {
    if (departmentId === doctor.departmentId) return
    const target = reference.department(departmentId)
    try {
      await move.mutateAsync({ doctorId: doctor.doctorId, departmentId })
      toast.success(t.doctors.moved(name, target?.name ?? ''))
    } catch (failure) {
      toast.error(t.doctors.moveFailed, { description: describeError(failure) })
    }
  }

  return (
    <div className={styles.sheetSections}>
      <section className={styles.group} aria-labelledby="doctor-bookable">
        <h3 id="doctor-bookable" className={styles.legend}>
          {t.doctors.bookable}
        </h3>
        {can.manage ? (
          <Switch isSelected={doctor.isActive} isDisabled={pendingId === doctor.doctorId} onChange={(next) => void toggle(doctor, next)}>
            {doctor.isActive ? t.doctors.bookableOn : t.doctors.bookableOff}
          </Switch>
        ) : (
          <p>{doctor.isActive ? t.doctors.bookableOn : t.doctors.bookableOff}</p>
        )}
        <p className={styles.groupHint}>{t.doctors.bookableHint}</p>
      </section>

      <section className={styles.group} aria-labelledby="doctor-department">
        <h3 id="doctor-department" className={styles.legend}>
          {t.doctors.department}
        </h3>
        <div className={styles.inlineForm}>
          <Select
            label={t.doctors.department}
            hideLabel
            options={options}
            value={departmentId}
            onChange={setDepartmentId}
            isDisabled={!can.manage}
          />
          {can.manage ? (
            <Button variant="secondary" onPress={() => void saveDepartment()} isPending={move.isPending}>
              {t.doctors.moveDepartment}
            </Button>
          ) : (
            <LockedAction>{t.doctors.moveDepartment}</LockedAction>
          )}
        </div>
        <p className={styles.groupHint}>{t.doctors.moveHint}</p>
      </section>

      <section className={styles.group} aria-labelledby="doctor-account">
        <h3 id="doctor-account" className={styles.legend}>
          {t.doctors.account}
        </h3>
        <p>
          {t.doctors.username}: <strong className={styles.code}>{doctor.name}</strong>
        </p>
        {can.manage ? (
          <Button variant="secondary" icon="key" onPress={() => setResetting(true)}>
            {t.staff.reset}
          </Button>
        ) : (
          <LockedAction icon="key">{t.staff.reset}</LockedAction>
        )}
        {resetting && <ResetPasswordDialog userId={doctor.userId} userName={doctor.name} locked={false} onClose={() => setResetting(false)} />}
      </section>
    </div>
  )
}

function HoursTab({
  doctor,
  schedule,
  draft,
  setDraft,
  dirty,
}: {
  doctor: DoctorDto
  schedule: ScheduleDto | undefined
  draft: ScheduleDraft
  setDraft: (draft: ScheduleDraft) => void
  dirty: boolean
}) {
  const { t } = useI18n()
  const can = useCan()
  const create = useCreateSchedule()
  const change = useChangeSchedule()
  const [problems, setProblems] = useState<ScheduleProblems | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const name = personName(doctor.name)
  const pending = create.isPending || change.isPending

  const save = async () => {
    if (schedule && !dirty) return
    const found = scheduleProblems(draft)
    setProblems(found)
    if (Object.keys(found).length > 0) return
    setFailure(null)
    try {
      if (schedule) {
        const result = await withStrandingCheck((cancel) => change.mutateAsync({ scheduleId: schedule.scheduleId, input: inputOf(draft), cancel }), {
          title: t.doctors.hoursAffectedTitle(name),
          keepLabel: t.doctors.keepHours,
        })
        if (result === null) return
      } else {
        await create.mutateAsync({ doctorId: doctor.doctorId, ...inputOf(draft) })
      }
      setProblems(null)
      toast.success(t.doctors.hoursSaved(name))
    } catch (error) {
      setFailure(describeError(error))
    }
  }

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {!schedule && (
        <p className={styles.notice}>
          <Pictogram name="info" />
          {t.doctors.noHoursYet(name)}
        </p>
      )}
      <ScheduleEditor
        draft={draft}
        onChange={(next) => {
          setDraft(next)
          setProblems(scheduleProblems(next))
        }}
        problems={problems}
      />
      {failure && (
        <p className={styles.formError} role="alert">
          <Pictogram name="alert" />
          {failure}
        </p>
      )}
      <div className={styles.formActions}>
        {dirty && (
          <Button variant="tertiary" onPress={() => setDraft(draftOf(schedule))} isDisabled={pending}>
            {t.doctors.resetHours}
          </Button>
        )}
        {can.manage ? (
          <Button variant="primary" type="submit" icon="check" isPending={pending}>
            {schedule ? t.doctors.saveHours : t.doctors.createHours}
          </Button>
        ) : (
          <LockedAction icon="check">{schedule ? t.doctors.saveHours : t.doctors.createHours}</LockedAction>
        )}
      </div>
    </form>
  )
}
