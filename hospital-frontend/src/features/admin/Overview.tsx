import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-aria-components'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import { usePendingUsers, useSignInProblems } from '../../data/admin'
import { useCan } from '../../data/can'
import { useReference } from '../../data/reference'
import { useSession } from '../../data/session'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { personName } from '../../lib/names'
import { LinkButton } from '../../ui/Button'
import type { IconName } from '../../ui/icons'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pictogram } from '../../ui/Pictogram'
import { ErrorState, Skeleton } from '../../ui/States'
import styles from './Admin.module.css'

type CardProps = {
  icon: IconName
  title: string
  count: number | null
  text: string
  clearText: string
  href: LinkProps['href']
  linkLabel: string
  locked?: boolean
  error?: unknown
  onRetry?: () => void
}

function Card({ icon, title, count, text, clearText, href, linkLabel, locked, error, onRetry }: CardProps) {
  const { t, fmt } = useI18n()
  if (locked) {
    return (
      <li className={styles.card} data-state="locked">
        <span className={styles.cardIcon} aria-hidden="true">
          <Pictogram name="lock" />
        </span>
        <div className={styles.cardText}>
          <h3 className={styles.cardTitle}>{title}</h3>
          <p className={styles.cardBody}>{t.overview.lockedCard}</p>
        </div>
      </li>
    )
  }
  if (error) {
    return (
      <li className={styles.card} data-state="error">
        <div className={styles.cardText}>
          <h3 className={styles.cardTitle}>{title}</h3>
          <ErrorState compact message={describeError(error)} onRetry={onRetry} />
        </div>
      </li>
    )
  }
  if (count === null) {
    return (
      <li className={styles.card} data-state="loading" aria-busy="true">
        <div className={styles.cardText}>
          <h3 className={styles.cardTitle}>{title}</h3>
          <Skeleton lines={2} />
        </div>
      </li>
    )
  }
  const attention = count > 0
  return (
    <li className={styles.card} data-state={attention ? 'attention' : 'clear'}>
      <span className={styles.cardIcon} aria-hidden="true">
        <Pictogram name={attention ? icon : 'check'} />
      </span>
      <div className={styles.cardText}>
        <h3 className={styles.cardTitle}>
          <Link href={href} className={styles.cardLink}>
            {title}
          </Link>
        </h3>
        <p className={styles.cardCount}>
          <span className={styles.cardNumber}>{fmt.number(count)}</span>
        </p>
        <p className={styles.cardBody}>{attention ? text : clearText}</p>
      </div>
      <span className={styles.cardGo} aria-hidden="true">
        {linkLabel}
        <Pictogram name="arrowRight" size={16} />
      </span>
    </li>
  )
}

export function Overview() {
  const { t } = useI18n()
  useDocumentTitle(t.nav.overview)
  const can = useCan()
  const session = useSession()
  const now = useNow()
  const reference = useReference()
  const pending = usePendingUsers()
  const dayAgo = Math.floor((now - 24 * 60 * 60_000) / 60_000) * 60_000
  const signIns = useSignInProblems(dayAgo)
  const data = reference.data

  const doctorsWithoutHours = data ? data.doctors.filter((doctor) => doctor.isActive && !data.schedule(doctor.doctorId)) : []
  const emptyDepartments = data
    ? data.departments.filter((department) => department.isActive && !data.doctors.some((doctor) => doctor.isActive && doctor.departmentId === department.id))
    : []
  const firstWithoutHours = doctorsWithoutHours[0]
  const firstEmpty = emptyDepartments[0]

  const addDoctor = can.manage ? (
    <LinkButton variant="primary" icon="userPlus" href={{ to: '/admin/doctors/new' }}>
      {t.doctors.add}
    </LinkButton>
  ) : (
    <LockedAction icon="userPlus">{t.doctors.add}</LockedAction>
  )

  const greeting: ReactNode = session ? t.overview.greeting(personName(session.userName)) : null

  return (
    <Page>
      <PageHeading title={t.nav.overview} eyebrow={greeting} subtitle={t.overview.subtitle} actions={addDoctor} />
      <section aria-labelledby="overview-attention">
        <h2 id="overview-attention" className="visually-hidden">
          {t.overview.attentionTitle}
        </h2>
        <ul className={styles.cards}>
          <Card
            icon="person"
            title={t.overview.pendingTitle}
            count={pending.data ? pending.data.length : null}
            text={t.overview.pendingText(pending.data?.length ?? 0)}
            clearText={t.overview.pendingClear}
            href={{ to: '/admin/users', search: { q: 'Pending' } }}
            linkLabel={t.overview.review}
            locked={!can.readUsers}
            error={pending.error}
            onRetry={() => void pending.refetch()}
          />
          <Card
            icon="clock"
            title={t.overview.noHoursTitle}
            count={data ? doctorsWithoutHours.length : null}
            text={t.overview.noHoursText(doctorsWithoutHours.length)}
            clearText={t.overview.noHoursClear}
            href={
              doctorsWithoutHours.length === 1 && firstWithoutHours
                ? { to: '/admin/doctors', search: { doctor: firstWithoutHours.doctorId, tab: 'hours' } }
                : { to: '/admin/doctors', search: { view: 'hours' } }
            }
            linkLabel={t.overview.setHours}
            error={reference.error}
            onRetry={reference.refetch}
          />
          <Card
            icon="building"
            title={t.overview.emptyDepartmentsTitle}
            count={data ? emptyDepartments.length : null}
            text={t.overview.emptyDepartmentsText(emptyDepartments.length)}
            clearText={t.overview.emptyDepartmentsClear}
            href={emptyDepartments.length === 1 && firstEmpty ? { to: '/admin/departments', search: { department: firstEmpty.id } } : { to: '/admin/departments' }}
            linkLabel={t.overview.review}
            error={reference.error}
            onRetry={reference.refetch}
          />
          <Card
            icon="shield"
            title={t.overview.signInTitle}
            count={signIns.data ? signIns.data.length : null}
            text={t.overview.signInText(signIns.data?.length ?? 0)}
            clearText={t.overview.signInClear}
            href={{ to: '/admin/audit-log', search: { q: 'SignIn' } }}
            linkLabel={t.overview.review}
            locked={!can.readAudit}
            error={signIns.error}
            onRetry={() => void signIns.refetch()}
          />
        </ul>
      </section>
    </Page>
  )
}
