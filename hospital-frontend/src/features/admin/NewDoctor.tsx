import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { createUser, loadUsers, type DoctorDto, type UserDto } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { usePendingUsers } from '../../data/admin'
import { budget } from '../../data/budget'
import { useCan } from '../../data/can'
import { keys } from '../../data/keys'
import { useChangeRole, useCreateDepartment, useCreateSchedule } from '../../data/mutations'
import { departmentsQuery, doctorsQuery, useReference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { usernameProblem } from '../../lib/accountRules'
import { departmentNameProblem } from '../../lib/departmentName'
import { personName } from '../../lib/names'
import { generatePassword } from '../../lib/password'
import { scheduleProblems, type ScheduleDraft, type ScheduleProblems } from '../../lib/scheduleRules'
import { clockLabel } from '../../lib/time'
import { Breadcrumbs } from '../../ui/Breadcrumbs'
import { Button, LinkButton } from '../../ui/Button'
import { Choice } from '../../ui/Choice'
import { LeaveGuard } from '../../ui/LeaveGuard'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pictogram } from '../../ui/Pictogram'
import { Select } from '../../ui/Select'
import { ZoneTile } from '../../ui/Signage'
import { ErrorState, Skeleton } from '../../ui/States'
import { StepList, type Step } from '../../ui/StepList'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import { departmentNameMessage } from './departmentNameMessage'
import { PasswordReveal } from './PasswordReveal'
import { ScheduleEditor } from './ScheduleEditor'
import { defaultDraft, inputOf } from './scheduleDraft'
import styles from './Admin.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

type Account = { userId: number; userName: string; password: string | null }
type Made = { doctor: DoctorDto; departmentName: string }
type Stage = 'account' | 'department' | 'hours' | 'done'

function sameName(left: string, right: string) {
  return left.trim().toLocaleLowerCase('en') === right.trim().toLocaleLowerCase('en')
}

export function NewDoctor() {
  const { t, fmt } = useI18n()
  useDocumentTitle(t.newDoctor.title)
  const can = useCan()
  const reference = useReference()
  const [account, setAccount] = useState<Account | null>(null)
  const [made, setMade] = useState<Made | null>(null)
  const [hours, setHours] = useState<ScheduleDraft | null>(null)
  const [skippedHours, setSkippedHours] = useState(false)
  const [run, setRun] = useState(0)

  const stage: Stage = !account ? 'account' : !made ? 'department' : !hours && !skippedHours ? 'hours' : 'done'
  const name = account ? personName(account.userName) : ''

  const restart = () => {
    setAccount(null)
    setMade(null)
    setHours(null)
    setSkippedHours(false)
    setRun((value) => value + 1)
  }

  const state = (step: Stage): Step['state'] => {
    const order: Stage[] = ['account', 'department', 'hours', 'done']
    const at = order.indexOf(stage)
    const index = order.indexOf(step)
    return index < at ? 'done' : index === at ? 'current' : 'upcoming'
  }

  const steps: Step[] = [
    {
      id: 'account',
      title: t.newDoctor.accountStep,
      state: state('account'),
      summary: account ? (
        <span>
          <strong>{name}</strong> · <span className={styles.code}>{account.userName}</span>
        </span>
      ) : null,
      content: <AccountStep key={run} onDone={setAccount} />,
    },
    {
      id: 'department',
      title: t.newDoctor.departmentStep,
      state: state('department'),
      summary: made ? <DepartmentSummary doctor={made.doctor} departmentName={made.departmentName} /> : null,
      content: account ? <DepartmentStep account={account} onDone={setMade} /> : null,
    },
    {
      id: 'hours',
      title: t.newDoctor.hoursStep,
      state: state('hours'),
      summary: hours ? (
        <span>
          {clockLabel(hours.startHour * 60)}–{clockLabel(hours.endHour * 60)} · {fmt.workingDays([...hours.workingDays])} · {t.doctors.minutes(hours.slotDurationMin)}
        </span>
      ) : skippedHours ? (
        <span>{t.newDoctor.hoursSkipped}</span>
      ) : null,
      content: made ? <HoursStep doctor={made.doctor} onDone={setHours} onSkip={() => setSkippedHours(true)} /> : null,
    },
    {
      id: 'done',
      title: t.newDoctor.doneStep,
      state: stage === 'done' ? 'current' : 'upcoming',
      content: made ? (
        <div className={styles.doneStep}>
          <p className={styles.doneLead}>
            <Pictogram name="check" />
            {hours ? t.newDoctor.readyBookable(name) : t.newDoctor.readyNoHours(name)}
          </p>
          <div className={styles.formActions} data-align="start">
            <LinkButton variant="primary" href={{ to: '/admin/doctors', search: { doctor: made.doctor.doctorId } }}>
              {t.newDoctor.openDoctor}
            </LinkButton>
            <Button variant="secondary" icon="userPlus" onPress={restart}>
              {t.newDoctor.addAnother}
            </Button>
          </div>
        </div>
      ) : null,
    },
  ]

  return (
    <Page width="narrow">
      <PageHeading
        title={t.newDoctor.title}
        subtitle={t.newDoctor.subtitle}
        before={<Breadcrumbs label={t.common.breadcrumbs} items={[{ label: t.nav.doctors, href: { to: '/admin/doctors' } }, { label: t.newDoctor.title }]} />}
      />
      {!can.manage ? (
        <div className={styles.lockedPanel}>
          <p>{t.newDoctor.demo}</p>
          <LockedAction icon="userPlus">{t.newDoctor.accountStep}</LockedAction>
        </div>
      ) : reference.isPending ? (
        <Skeleton lines={4} />
      ) : reference.error ? (
        <ErrorState message={describeError(reference.error)} onRetry={reference.refetch} />
      ) : (
        <>
          {account?.password && (
            <div className={styles.revealPanel}>
              <PasswordReveal password={account.password} name={name} />
            </div>
          )}
          <StepList steps={steps} label={t.newDoctor.steps} />
          <LeaveGuard when={account !== null && stage !== 'done'} title={t.newDoctor.leaveTitle} actionLabel={t.newDoctor.leaveAction} safeLabel={t.newDoctor.leaveKeep}>
            <p>{t.newDoctor.leaveText(name)}</p>
            {account?.password && <p>{t.newDoctor.leavePassword}</p>}
          </LeaveGuard>
        </>
      )}
    </Page>
  )
}

function DepartmentSummary({ doctor, departmentName }: { doctor: DoctorDto; departmentName: string }) {
  const reference = useReference()
  const zone = reference.data?.zone(doctor.departmentId)
  return (
    <span className={styles.inlineZone}>
      {zone && <ZoneTile code={zone.code} hue={zone.hue} size="sm" />}
      {departmentName}
    </span>
  )
}

function AccountStep({ onDone }: { onDone: (account: Account) => void }) {
  const { t } = useI18n()
  const client = useQueryClient()
  const pending = usePendingUsers()
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [userName, setUserName] = useState('')
  const [existing, setExisting] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const [busy, setBusy] = useState(false)
  const waiting: UserDto[] = pending.data ?? []

  const submit = async () => {
    if (mode === 'existing') {
      const user = waiting.find((item) => item.userId === existing)
      if (!user) {
        setProblem(t.newDoctor.pickAccount)
        focusInvalid()
        return
      }
      onDone({ userId: user.userId, userName: user.userName, password: null })
      return
    }
    const found = usernameProblem(userName)
    if (found) {
      setProblem(found === 'required' ? t.staff.usernameRequired : t.staff.usernameInvalid)
      focusInvalid()
      return
    }
    setProblem(null)
    setBusy(true)
    const trimmed = userName.trim()
    const password = generatePassword()
    try {
      await budget.run(() => createUser(trimmed, password))
      await client.invalidateQueries({ queryKey: keys.users })
      const page = await budget.run(() => loadUsers(trimmed, 1))
      const user = page.items.find((item) => sameName(item.userName, trimmed))
      if (!user) throw new Error(t.newDoctor.accountNotFound)
      toast.success(t.staff.created(personName(user.userName)))
      onDone({ userId: user.userId, userName: user.userName, password })
    } catch (failure) {
      setProblem(describeError(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      ref={formRef}
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {waiting.length > 0 && (
        <Choice
          label={t.newDoctor.accountKind}
          options={[
            { id: 'new', label: t.newDoctor.newAccount },
            { id: 'existing', label: t.newDoctor.existingAccount(waiting.length) },
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next)
            setProblem(null)
          }}
        />
      )}
      {mode === 'new' ? (
        <TextField
          label={t.staff.username}
          description={userName.trim() && !usernameProblem(userName) ? t.staff.shownAs(personName(userName.trim())) : t.staff.usernameHint}
          value={userName}
          onChange={setUserName}
          errorMessage={problem}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={40}
          isRequired
        />
      ) : (
        <Select
          label={t.newDoctor.waitingAccount}
          options={waiting.map((user) => ({ id: user.userId, label: personName(user.userName), description: user.userName }))}
          value={existing}
          onChange={setExisting}
          errorMessage={problem}
          placeholder={t.newDoctor.pickAccount}
        />
      )}
      <div className={styles.formActions} data-align="start">
        <Button variant="primary" type="submit" iconAfter="arrowRight" isPending={busy}>
          {mode === 'new' ? t.newDoctor.createAccount : t.common.continue}
        </Button>
      </div>
      <LeaveGuard when={mode === 'new' && userName.trim() !== '' && !busy} />
    </form>
  )
}

function DepartmentStep({ account, onDone }: { account: Account; onDone: (made: Made) => void }) {
  const { t } = useI18n()
  const client = useQueryClient()
  const reference = useReference()
  const createDepartment = useCreateDepartment()
  const changeRole = useChangeRole()
  const data = reference.data
  const active = data ? data.departments.filter((department) => department.isActive) : []
  const [mode, setMode] = useState<'existing' | 'new'>(active.length > 0 ? 'existing' : 'new')
  const [departmentId, setDepartmentId] = useState<number | null>(active[0]?.id ?? null)
  const [newName, setNewName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const [busy, setBusy] = useState(false)
  const name = personName(account.userName)

  const submit = async () => {
    let targetId = departmentId
    let targetName = data?.department(departmentId ?? undefined)?.name ?? ''
    if (mode === 'new') {
      const trimmed = newName.trim()
      const found = departmentNameProblem(trimmed)
      if (found) {
        setProblem(departmentNameMessage(found, t))
        focusInvalid()
        return
      }
      targetName = trimmed
    } else if (targetId === null) {
      setProblem(t.newDoctor.pickDepartment)
      focusInvalid()
      return
    }
    setProblem(null)
    setBusy(true)
    try {
      if (mode === 'new') {
        const existing = data?.departments.find((department) => sameName(department.name, targetName))
        if (existing) targetId = existing.id
        else {
          await createDepartment.mutateAsync(targetName)
          const departments = await client.fetchQuery({ ...departmentsQuery(), staleTime: 0 })
          targetId = departments.find((department) => sameName(department.name, targetName))?.id ?? null
        }
        if (targetId === null) throw new Error(t.newDoctor.departmentNotFound)
      }
      if (targetId === null) return
      await changeRole.mutateAsync({ userId: account.userId, role: 'Doctor', departmentId: targetId })
      const doctors = await client.fetchQuery({ ...doctorsQuery(), staleTime: 0 })
      const doctor = doctors.find((item) => item.userId === account.userId)
      if (!doctor) throw new Error(t.newDoctor.doctorNotFound)
      toast.success(t.newDoctor.madeDoctor(name, targetName))
      onDone({ doctor, departmentName: targetName })
    } catch (failure) {
      setProblem(describeError(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      ref={formRef}
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <Choice
        label={t.newDoctor.departmentKind}
        options={[
          { id: 'existing', label: t.newDoctor.existingDepartment },
          { id: 'new', label: t.newDoctor.newDepartment },
        ]}
        value={mode}
        onChange={(next) => {
          setMode(next)
          setProblem(null)
        }}
      />
      {mode === 'existing' ? (
        <Select
          label={t.doctors.department}
          options={active.map((department) => ({ id: department.id, label: department.name, description: data?.zone(department.id).code }))}
          value={departmentId}
          onChange={setDepartmentId}
          errorMessage={problem}
          placeholder={t.newDoctor.pickDepartment}
        />
      ) : (
        <TextField label={t.departments.name} value={newName} onChange={setNewName} errorMessage={problem} maxLength={100} isRequired />
      )}
      <div className={styles.formActions} data-align="start">
        <Button variant="primary" type="submit" iconAfter="arrowRight" isPending={busy}>
          {t.newDoctor.makeDoctor(name)}
        </Button>
      </div>
    </form>
  )
}

function HoursStep({ doctor, onDone, onSkip }: { doctor: DoctorDto; onDone: (draft: ScheduleDraft) => void; onSkip: () => void }) {
  const { t } = useI18n()
  const create = useCreateSchedule()
  const [draft, setDraft] = useState<ScheduleDraft>(defaultDraft)
  const [problems, setProblems] = useState<ScheduleProblems | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const submit = async () => {
    const found = scheduleProblems(draft)
    setProblems(found)
    if (Object.keys(found).length > 0) return
    setFailure(null)
    try {
      await create.mutateAsync({ doctorId: doctor.doctorId, ...inputOf(draft) })
      toast.success(t.doctors.hoursSaved(personName(doctor.name)))
      onDone(draft)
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
        void submit()
      }}
    >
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
      <div className={styles.formActions} data-align="start">
        <Button variant="primary" type="submit" icon="check" isPending={create.isPending}>
          {t.doctors.createHours}
        </Button>
        <Button variant="tertiary" onPress={onSkip} isDisabled={create.isPending}>
          {t.newDoctor.skipHours}
        </Button>
      </div>
    </form>
  )
}
