import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useId, useState } from 'react'
import { usersPageSize, type UserDto, type UserRole } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import { useUserList } from '../../data/admin'
import { useCan } from '../../data/can'
import { useChangeRole, useCreateUser } from '../../data/mutations'
import { useReference } from '../../data/reference'
import { useSession } from '../../data/session'
import { withStrandingCheck } from '../../data/stranding'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { usernameProblem } from '../../lib/accountRules'
import { personName } from '../../lib/names'
import { generatePassword } from '../../lib/password'
import { Button } from '../../ui/Button'
import { Choice } from '../../ui/Choice'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pager } from '../../ui/Pager'
import { Pictogram } from '../../ui/Pictogram'
import { SearchField } from '../../ui/SearchField'
import { Select } from '../../ui/Select'
import { SideSheet } from '../../ui/SideSheet'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import table from '../../ui/Table.module.css'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import { PasswordReveal } from './PasswordReveal'
import { ResetPasswordDialog } from './ResetPasswordDialog'
import styles from './Admin.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

type EditableRole = 'Pending' | 'FrontDesk' | 'Doctor' | 'Admin'

const editableRoles: EditableRole[] = ['FrontDesk', 'Doctor', 'Admin', 'Pending']

function isEditable(role: UserRole): role is EditableRole {
  return (editableRoles as string[]).includes(role)
}

export function Staff() {
  const { t, fmt } = useI18n()
  useDocumentTitle(t.nav.staff)
  const search = useSearch({ from: '/app/admin/users' })
  const navigate = useNavigate({ from: '/admin/users' })
  const can = useCan()
  const session = useSession()
  const now = useNow()
  const q = search.q ?? ''
  const page = search.page ?? 1
  const list = useUserList(q, page)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<UserDto | null>(null)
  const [resetting, setResetting] = useState<UserDto | null>(null)
  const [draft, setDraft] = useState(q)
  const [sent, setSent] = useState(q)
  const [seenQ, setSeenQ] = useState(q)
  if (seenQ !== q) {
    setSeenQ(q)
    if (q !== sent) {
      setDraft(q)
      setSent(q)
    }
  }

  useEffect(() => {
    const next = draft.trim()
    if (next === q) return
    const timer = window.setTimeout(() => {
      setSent(next)
      void navigate({ to: '/admin/users', search: { q: next || undefined }, replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, navigate])

  const items = list.data?.items ?? []
  const newAccount = can.manage ? (
    <Button variant="primary" icon="userPlus" onPress={() => setCreating(true)}>
      {t.staff.add}
    </Button>
  ) : (
    <LockedAction icon="userPlus">{t.staff.add}</LockedAction>
  )

  return (
    <Page>
      <PageHeading title={t.nav.staff} subtitle={t.staff.subtitle} actions={newAccount} />
      {can.readUsers && (
        <div className={styles.toolbar}>
          <SearchField className={styles.toolbarSearch} label={t.staff.search} placeholder={t.staff.searchPlaceholder} value={draft} onChange={setDraft} />
        </div>
      )}
      {!can.readUsers ? (
        <EmptyState icon="lock" title={t.staff.demoTitle}>
          {t.staff.demoText}
        </EmptyState>
      ) : list.isPending ? (
        <Skeleton lines={8} label={t.staff.loading} />
      ) : list.error && !list.data ? (
        <ErrorState message={describeError(list.error)} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="search" title={q ? t.staff.noMatch(q) : t.staff.empty} />
      ) : (
        <>
          <div className={table.wrap} aria-busy={list.isPlaceholderData || undefined}>
            <table className={table.table}>
              <caption className="visually-hidden">{t.staff.caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.staff.person}</th>
                  <th scope="col">{t.staff.role}</th>
                  <th scope="col" className={table.hideSmall}>
                    {t.staff.signIn}
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">{t.staff.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((user) => {
                  const own = session?.userId === user.userId
                  const locked = user.lockedUntil !== null && new Date(user.lockedUntil).getTime() > now
                  const name = personName(user.userName)
                  return (
                    <tr key={user.userId} className={table.row} data-current={search.user === user.userId || undefined}>
                      <th scope="row" className={`${table.cell} ${table.primaryCell}`}>
                        <span className={styles.personName}>
                          {name}
                          {own && <span className={styles.youTag}>{t.staff.you}</span>}
                        </span>
                        <span className={`${table.muted} ${styles.code} ${styles.handle}`}>{user.userName}</span>
                      </th>
                      <td className={table.cell}>
                        <span className={styles.roleTag} data-role={user.role}>
                          {t.roles[user.role]}
                        </span>
                      </td>
                      <td className={`${table.cell} ${locked ? table.fullSmall : table.hideSmall}`}>
                        {locked && user.lockedUntil ? (
                          <span className={styles.lockedText}>
                            <Pictogram name="lock" size={16} />
                            {t.staff.lockedUntil(fmt.time(new Date(user.lockedUntil)))}
                          </span>
                        ) : (
                          <span className={table.muted}>{t.staff.canSignIn}</span>
                        )}
                      </td>
                      <td className={`${table.cell} ${table.end} ${table.fullSmall}`}>
                        <span className={styles.rowActions}>
                          {!can.manage ? null : own ? (
                            <LockedAction size="sm" icon="person" reason={t.staff.ownRow} hint={t.staff.ownHint}>
                              {t.staff.changeRole}
                            </LockedAction>
                          ) : (
                            <>
                              {isEditable(user.role) ? (
                                <Button size="sm" variant="secondary" icon="person" onPress={() => setEditing(user)} aria-label={t.staff.changeRoleFor(name)}>
                                  {t.staff.changeRole}
                                </Button>
                              ) : (
                                <LockedAction size="sm" icon="person" reason={t.staff.demoRole} hint={t.staff.demoRoleHint}>
                                  {t.staff.changeRole}
                                </LockedAction>
                              )}
                              <Button
                                size="sm"
                                variant="tertiary"
                                icon="key"
                                onPress={() => setResetting(user)}
                                aria-label={locked ? t.staff.resetAndUnlockFor(name) : t.staff.resetFor(name)}
                              >
                                {locked ? t.staff.resetAndUnlock : t.staff.reset}
                              </Button>
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {list.data && (
            <Pager
              page={page}
              pageSize={usersPageSize}
              shown={items.length}
              hasNextPage={list.data.hasNextPage}
              onPage={(next) => void navigate({ to: '/admin/users', search: (previous) => ({ ...previous, page: next > 1 ? next : undefined }) })}
              label={t.staff.pages}
            />
          )}
        </>
      )}
      {creating && <NewAccountSheet onClose={() => setCreating(false)} />}
      {editing && <RoleSheet user={editing} onClose={() => setEditing(null)} />}
      {resetting && (
        <ResetPasswordDialog
          userId={resetting.userId}
          userName={resetting.userName}
          locked={resetting.lockedUntil !== null && new Date(resetting.lockedUntil).getTime() > now}
          onClose={() => setResetting(null)}
        />
      )}
    </Page>
  )
}

function NewAccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const formId = useId()
  const create = useCreateUser()
  const [userName, setUserName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const [created, setCreated] = useState<{ name: string; password: string } | null>(null)

  const save = async () => {
    const found = usernameProblem(userName)
    if (found) {
      setProblem(found === 'required' ? t.staff.usernameRequired : t.staff.usernameInvalid)
      focusInvalid()
      return
    }
    setProblem(null)
    const password = generatePassword()
    const trimmed = userName.trim()
    try {
      await create.mutateAsync({ name: trimmed, password })
      setCreated({ name: trimmed, password })
    } catch (failure) {
      setProblem(describeError(failure))
    }
  }

  if (created) {
    return (
      <SideSheet isOpen onClose={onClose} title={t.staff.createdTitle(personName(created.name))} footer={<Button variant="primary" onPress={onClose}>{t.common.done}</Button>}>
        <div className={styles.form}>
          <p>{t.staff.createdLead}</p>
          <PasswordReveal password={created.password} name={personName(created.name)} />
        </div>
      </SideSheet>
    )
  }

  return (
    <SideSheet
      isOpen
      onClose={onClose}
      title={t.staff.newTitle}
      dirty={userName.trim() !== '' && !create.isPending}
      footer={
        <>
          <Button variant="secondary" onPress={onClose} isDisabled={create.isPending}>
            {t.common.close}
          </Button>
          <Button variant="primary" type="submit" form={formId} icon="check" isPending={create.isPending}>
            {t.staff.create}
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
        <p className={styles.groupHint}>
          <Pictogram name="info" size={16} />
          {t.staff.newHint}
        </p>
      </form>
    </SideSheet>
  )
}

function RoleSheet({ user, onClose }: { user: UserDto; onClose: () => void }) {
  const { t } = useI18n()
  const formId = useId()
  const reference = useReference()
  const change = useChangeRole()
  const current = isEditable(user.role) ? user.role : 'Pending'
  const [role, setRole] = useState<EditableRole>(current)
  const [departmentId, setDepartmentId] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const name = personName(user.userName)
  const departments = reference.data?.departments.filter((department) => department.isActive) ?? []
  const needsDepartment = role === 'Doctor' && user.role !== 'Doctor'
  const dirty = role !== current || departmentId !== null

  const save = async () => {
    if (role === current) {
      onClose()
      return
    }
    if (needsDepartment && departmentId === null) {
      setProblem(t.staff.pickDepartment)
      focusInvalid()
      return
    }
    setProblem(null)
    try {
      const result = await withStrandingCheck(
        (cancel) => change.mutateAsync({ userId: user.userId, role, departmentId: needsDepartment ? (departmentId ?? undefined) : undefined, cancel }),
        { title: t.staff.roleAffectedTitle(name), keepLabel: t.staff.keepRole(t.roles[current]) },
      )
      if (result === null) return
      toast.success(t.staff.roleChanged(name, t.roles[role]))
      onClose()
    } catch (failure) {
      setProblem(describeError(failure))
    }
  }

  return (
    <SideSheet
      isOpen
      onClose={onClose}
      title={t.staff.roleTitle}
      eyebrow={name}
      dirty={dirty && !change.isPending}
      footer={
        <>
          <Button variant="secondary" onPress={onClose} isDisabled={change.isPending}>
            {t.common.close}
          </Button>
          <Button variant="primary" type="submit" form={formId} icon="check" isPending={change.isPending} isDisabled={role === current}>
            {t.staff.saveRole}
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
        <Choice
          label={t.staff.role}
          layout="cards"
          options={editableRoles.map((id) => ({ id, label: t.roles[id], description: t.staff.roleHelp[id] }))}
          value={role}
          onChange={(next) => {
            setRole(next)
            setProblem(null)
          }}
          errorMessage={needsDepartment ? null : problem}
        />
        {needsDepartment && (
          <Select
            label={t.staff.department}
            options={departments.map((department) => ({ id: department.id, label: department.name, description: reference.data?.zone(department.id).code }))}
            value={departmentId}
            onChange={setDepartmentId}
            errorMessage={problem}
            placeholder={t.staff.pickDepartment}
            isRequired
          />
        )}
        {user.role === 'Doctor' && role !== 'Doctor' && (
          <p className={styles.notice}>
            <Pictogram name="alert" />
            {t.staff.leavingDoctor}
          </p>
        )}
      </form>
    </SideSheet>
  )
}
