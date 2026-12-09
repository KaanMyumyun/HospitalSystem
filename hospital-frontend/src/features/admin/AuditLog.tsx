import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { pageSize, type AuditLogEntryDto } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import { useAuditList } from '../../data/admin'
import { useCan } from '../../data/can'
import { useReference } from '../../data/reference'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { dayOf } from '../../lib/calendar'
import { humanizeAction, personName } from '../../lib/names'
import { TextLink } from '../../ui/Button'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pager } from '../../ui/Pager'
import { Pictogram } from '../../ui/Pictogram'
import { SearchField } from '../../ui/SearchField'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import { auditDetail, type AuditNames } from './auditDetail'
import { auditLink, auditTone, groupByDay, type AuditLink } from './auditModel'
import styles from './Admin.module.css'

function LinkTo({ link }: { link: AuditLink }) {
  const { t } = useI18n()
  if (link.kind === 'doctor') {
    return (
      <TextLink href={{ to: '/admin/doctors', search: { doctor: link.doctorId, tab: link.tab } }}>
        {link.tab === 'hours' ? t.audit.openHours : t.audit.openDoctor}
      </TextLink>
    )
  }
  if (link.kind === 'department') {
    return <TextLink href={{ to: '/admin/departments', search: { department: link.departmentId } }}>{t.audit.openDepartment}</TextLink>
  }
  return <TextLink href={{ to: '/admin/users', search: { q: link.userName } }}>{t.audit.openAccount}</TextLink>
}

export function AuditLog() {
  const { t, fmt } = useI18n()
  useDocumentTitle(t.nav.auditLog)
  const search = useSearch({ from: '/app/admin/audit-log' })
  const navigate = useNavigate({ from: '/admin/audit-log' })
  const can = useCan()
  const now = useNow()
  const reference = useReference()
  const q = search.q ?? ''
  const page = search.page ?? 1
  const list = useAuditList(q, page)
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
      void navigate({ to: '/admin/audit-log', search: { q: next || undefined }, replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, navigate])

  const schedules = reference.data?.schedules
  const doctorOfSchedule = (scheduleId: number) => schedules?.find((schedule) => schedule.scheduleId === scheduleId)?.doctorId
  const items = list.data?.items ?? []
  const groups = groupByDay(items)
  const names: AuditNames = {
    doctor: (id) => {
      const found = reference.data?.doctor(id)
      return found ? personName(found.name) : undefined
    },
    department: (id) => reference.data?.department(id)?.name,
  }
  const actionText = (entry: AuditLogEntryDto) => (t.audit.actions as Record<string, string | undefined>)[entry.action] ?? humanizeAction(entry.action)

  return (
    <Page>
      <PageHeading title={t.nav.auditLog} subtitle={t.audit.subtitle} />
      {can.readAudit && (
        <div className={styles.toolbar}>
          <SearchField className={styles.toolbarSearch} label={t.audit.search} placeholder={t.audit.searchPlaceholder} value={draft} onChange={setDraft} />
        </div>
      )}
      {!can.readAudit ? (
        <EmptyState icon="lock" title={t.audit.demoTitle}>
          {t.audit.demoText}
        </EmptyState>
      ) : list.isPending ? (
        <Skeleton lines={8} label={t.audit.loading} />
      ) : list.error && !list.data ? (
        <ErrorState message={describeError(list.error)} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="search" title={q ? t.audit.noMatch(q) : t.audit.empty} />
      ) : (
        <>
          <div className={styles.auditDays} aria-busy={list.isPlaceholderData || undefined}>
            {groups.map((group) => {
              const day = dayOf(group.day)
              return (
                <section key={group.day} className={styles.auditDay} aria-labelledby={`audit-${group.day}`}>
                  <h2 id={`audit-${group.day}`} className={styles.auditDayTitle}>
                    {fmt.relativeDay(day, now) ?? fmt.longDate(day)}
                    <span className={styles.auditDayCount}>{t.audit.entries(group.entries.length)}</span>
                  </h2>
                  <ol className={styles.auditList}>
                    {group.entries.map((entry) => {
                      const link = auditLink(entry, doctorOfSchedule)
                      const detail = auditDetail(entry, t, fmt, names)
                      const tone = auditTone(entry.action)
                      return (
                        <li key={entry.id} className={styles.auditEntry} data-tone={tone}>
                          <time className={styles.auditTime} dateTime={entry.createdAt}>
                            {fmt.time(new Date(entry.createdAt))}
                          </time>
                          <div className={styles.auditBody}>
                            <p className={styles.auditWhat}>
                              {tone === 'security' && <Pictogram name="shield" size={16} label={t.audit.security} />}
                              <strong>{!entry.actor ? t.audit.system : entry.actor === 'Unknown' ? t.audit.someone : personName(entry.actor)}</strong>
                              <span>{actionText(entry)}</span>
                            </p>
                            {detail && <p className={styles.auditDetails}>{detail}</p>}
                          </div>
                          {link && (
                            <span className={styles.auditLink}>
                              <LinkTo link={link} />
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                </section>
              )
            })}
          </div>
          {list.data && (
            <Pager
              page={page}
              pageSize={pageSize}
              shown={items.length}
              hasNextPage={list.data.hasNextPage}
              onPage={(next) => void navigate({ to: '/admin/audit-log', search: (previous) => ({ ...previous, page: next > 1 ? next : undefined }) })}
              label={t.audit.pages}
            />
          )}
        </>
      )}
    </Page>
  )
}
