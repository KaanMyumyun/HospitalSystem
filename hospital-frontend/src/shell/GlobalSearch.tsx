import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useDeferredValue, useEffect, useMemo, useState, type RefObject } from 'react'
import { Collection, Header, ListBoxSection } from 'react-aria-components'
import { isAdmin, isDesk, navItemsOf } from '../app/roles'
import { useCan } from '../data/can'
import { userListQuery } from '../data/admin'
import { usePatientLookup } from '../data/patients'
import { useReference } from '../data/reference'
import type { Session } from '../data/session'
import { useI18n } from '../i18n/useI18n'
import { formatPhone } from '../lib/phone'
import { personName } from '../lib/names'
import { matchesAll } from '../lib/text'
import { ComboBox, ComboOption } from '../ui/ComboBox'
import type { IconName } from '../ui/icons'
import { Kbd } from '../ui/Signage'
import { openShellDialog } from './dialogs'
import field from '../ui/Field.module.css'
import styles from './Shell.module.css'

type Result = { id: string; label: string; description?: string; icon: IconName; run: () => void }
type Group = { id: string; title: string; items: Result[] }

const perGroup = 5
const maxGroups = 3

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export function GlobalSearch({ session, inputRef, onDone }: { session: Session; inputRef: RefObject<HTMLInputElement | null>; onDone: () => void }) {
  const { t, fmt, lang, setLanguage } = useI18n()
  const navigate = useNavigate()
  const can = useCan()
  const [input, setInput] = useState('')
  const term = useDeferredValue(input.trim())
  const lookupTerm = useDebounced(term, 300)
  const reference = useReference()
  const patients = usePatientLookup(lookupTerm, perGroup)
  const users = useQuery({ ...userListQuery('', 1), enabled: false })
  const desk = isDesk(session.role)
  const admin = isAdmin(session.role)

  const groups = useMemo((): Group[] => {
    const all: Group[] = []
    const matches = (text: string) => term !== '' && matchesAll(text, term)

    if (can.readPatients && term) {
      all.push({
        id: 'patients',
        title: t.search.patients,
        items: (patients.data?.items ?? []).slice(0, perGroup).map((patient) => ({
          id: `patient-${patient.patientId}`,
          label: patient.name,
          description: `${fmt.dateOnly(patient.dateOfBirth)} · ${formatPhone(patient.phoneNumber)}`,
          icon: 'person',
          run: () => void navigate({ to: '/patients/$patientId', params: { patientId: String(patient.patientId) } }),
        })),
      })
    }

    const data = reference.data
    if (data && term) {
      all.push({
        id: 'doctors',
        title: t.search.doctors,
        items: data.doctors
          .filter((doctor) => matches(`${personName(doctor.name)} ${doctor.name} ${data.department(doctor.departmentId)?.name ?? ''}`))
          .slice(0, perGroup)
          .map((doctor) => ({
            id: `doctor-${doctor.doctorId}`,
            label: personName(doctor.name),
            description: `${data.zone(doctor.departmentId).code} · ${data.department(doctor.departmentId)?.name ?? ''}`,
            icon: 'stethoscope',
            run: () =>
              desk
                ? void navigate({ to: '/reception', search: { doctor: doctor.doctorId } })
                : void navigate({ to: '/admin/doctors', search: { doctor: doctor.doctorId } }),
          })),
      })
      all.push({
        id: 'departments',
        title: t.search.departments,
        items: data.departments
          .filter((department) => matches(`${department.name} ${data.zone(department.id).code}`))
          .slice(0, perGroup)
          .map((department) => ({
            id: `department-${department.id}`,
            label: department.name,
            description: data.zone(department.id).code,
            icon: 'building',
            run: () =>
              desk
                ? void navigate({ to: '/reception', search: { view: 'day', dept: department.id } })
                : void navigate({ to: '/admin/departments', search: { department: department.id } }),
          })),
      })
    }

    if (admin && term && users.data) {
      all.push({
        id: 'staff',
        title: t.search.staff,
        items: users.data.items
          .filter((user) => matches(`${user.userName} ${personName(user.userName)}`))
          .slice(0, perGroup)
          .map((user) => ({
            id: `user-${user.userId}`,
            label: personName(user.userName),
            description: t.roles[user.role],
            icon: 'person',
            run: () => void navigate({ to: '/admin/users', search: { user: user.userId } }),
          })),
      })
    }

    const screens: Result[] = navItemsOf(session.role).map((item) => ({
      id: `screen-${item.key}`,
      label: t.nav[item.key],
      icon: item.icon,
      run: () => void navigate({ to: item.to }),
    }))

    const actions: Result[] = []
    if (desk) {
      actions.push({ id: 'action-book', label: t.search.newBooking, icon: 'calendarPlus', run: () => void navigate({ to: '/reception', search: { book: 'new' } }) })
    }
    if (admin) {
      actions.push({ id: 'action-doctor', label: t.search.addDoctor, icon: 'userPlus', run: () => void navigate({ to: '/admin/doctors/new' }) })
    }
    if (can.changePassword) {
      actions.push({ id: 'action-password', label: t.shell.changePassword, icon: 'key', run: () => openShellDialog('password') })
    }
    actions.push({ id: 'action-shortcuts', label: t.shell.shortcuts, icon: 'keyboard', run: () => openShellDialog('shortcuts') })
    actions.push({
      id: 'action-language',
      label: lang === 'en' ? 'Превключи на български' : 'Switch to English',
      icon: 'globe',
      run: () => setLanguage(lang === 'en' ? 'bg' : 'en'),
    })

    if (term) {
      all.push({ id: 'screens', title: t.search.screens, items: screens.filter((screen) => matches(screen.label)) })
      all.push({ id: 'actions', title: t.search.actions, items: actions.filter((action) => matches(action.label)).slice(0, perGroup) })
    } else {
      all.push({ id: 'screens', title: t.search.screens, items: screens })
      all.push({ id: 'actions', title: t.search.actions, items: actions.slice(0, perGroup) })
    }

    return all.filter((group) => group.items.length > 0).slice(0, maxGroups)
  }, [term, can, patients.data, reference.data, users.data, session.role, desk, admin, t, fmt, lang, setLanguage, navigate])

  const byId = useMemo(() => new Map(groups.flatMap((group) => group.items).map((item) => [item.id, item])), [groups])
  const searching = Boolean(can.readPatients && term && (lookupTerm !== term || patients.isFetching))

  return (
    <ComboBox<Group>
      label={desk ? t.search.labelDesk : t.search.label}
      hideLabel
      placeholder={desk ? t.search.placeholderDesk : t.search.placeholder}
      icon="search"
      showButton={false}
      className={styles.search}
      popoverClassName={styles.searchPopover}
      data-tone="band"
      inputRef={inputRef}
      inputValue={input}
      onInputChange={setInput}
      value={null}
      onChange={(key) => {
        if (key === null) {
          if (document.activeElement === inputRef.current) setInput('')
          return
        }
        const result = byId.get(String(key))
        setInput('')
        onDone()
        result?.run()
      }}
      items={groups}
      allowsEmptyCollection
      menuTrigger="input"
      emptyText={searching ? t.common.loading : t.search.empty}
      isLoading={searching}
      inputSuffix={<span className={styles.searchHint} aria-hidden="true"><Kbd>/</Kbd></span>}
    >
      {(group) => (
        <ListBoxSection id={group.id}>
          <Header className={field.sectionHeader}>{group.title}</Header>
          <Collection items={group.items}>
            {(item) => <ComboOption id={item.id} textValue={item.label} label={item.label} description={item.description} icon={item.icon} />}
          </Collection>
        </ListBoxSection>
      )}
    </ComboBox>
  )
}
