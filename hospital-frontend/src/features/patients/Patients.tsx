import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Link } from 'react-aria-components'
import { pageSize } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import { useCan } from '../../data/can'
import { patientQuery, usePatientList } from '../../data/patients'
import { hoverPrefetch } from '../../data/prefetch'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { todayKey } from '../../lib/calendar'
import { ageOn } from '../../lib/dates'
import { formatPhone } from '../../lib/phone'
import { LinkButton } from '../../ui/Button'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pager } from '../../ui/Pager'
import { SearchField } from '../../ui/SearchField'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import table from '../../ui/Table.module.css'
import styles from './Patients.module.css'

export function Patients() {
  const { t, fmt } = useI18n()
  useDocumentTitle(t.nav.patients)
  const search = useSearch({ from: '/app/patients' })
  const navigate = useNavigate({ from: '/patients' })
  const client = useQueryClient()
  const can = useCan()
  const today = todayKey(useNow())
  const q = search.q ?? ''
  const page = search.page ?? 1
  const list = usePatientList(q, page)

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
      void navigate({ to: '/patients', search: { q: next || undefined }, replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, navigate])

  const goToPage = (next: number) =>
    void navigate({ to: '/patients', search: (previous) => ({ ...previous, page: next > 1 ? next : undefined }) })

  const newBooking = can.book ? (
    <LinkButton variant="primary" icon="plus" href={{ to: '/reception', search: { book: 'new' } }}>
      {t.patients.newBooking}
    </LinkButton>
  ) : (
    <LockedAction icon="plus">{t.patients.newBooking}</LockedAction>
  )

  const items = list.data?.items ?? []

  return (
    <Page>
      <PageHeading title={t.nav.patients} subtitle={t.patients.subtitle} actions={newBooking} />

      <div className={styles.toolbar}>
        <SearchField
          className={styles.search}
          label={t.patients.searchLabel}
          placeholder={t.patients.searchPlaceholder}
          description={t.patients.searchHint}
          value={draft}
          onChange={setDraft}
          onSubmit={(value) => {
            const next = value.trim()
            setSent(next)
            void navigate({ to: '/patients', search: { q: next || undefined }, replace: true })
          }}
        />
      </div>

      <section className={styles.list} aria-labelledby="patients-results">
        <h2 id="patients-results" className="visually-hidden">
          {t.patients.results}
        </h2>
        {list.isPending ? (
          <Skeleton lines={6} label={t.patients.loading} />
        ) : list.error && !list.data ? (
          <ErrorState message={describeError(list.error)} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          q ? (
            <EmptyState icon="search" title={t.patients.noMatch(q)}>
              {t.patients.noMatchHint}
            </EmptyState>
          ) : (
            <EmptyState icon="patientCard" title={t.patients.emptyTitle} action={can.book ? newBooking : undefined}>
              {t.patients.emptyText}
            </EmptyState>
          )
        ) : (
          <>
            <div className={table.wrap} aria-busy={list.isPlaceholderData || undefined}>
              <table className={table.table}>
                <caption className="visually-hidden">{q ? t.patients.captionSearch(q) : t.patients.caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.patients.name}</th>
                    <th scope="col">{t.patients.born}</th>
                    <th scope="col">{t.patients.phone}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((patient) => (
                    <tr key={patient.patientId} className={table.row}>
                      <th scope="row" className={`${table.cell} ${table.primaryCell} ${table.fullSmall}`}>
                        <Link
                          className={table.rowLink}
                          href={{ to: '/patients/$patientId', params: { patientId: String(patient.patientId) } }}
                          {...hoverPrefetch(() => void client.prefetchQuery({ ...patientQuery(patient.patientId), staleTime: 30_000 }))}
                        >
                          {patient.name}
                        </Link>
                      </th>
                      <td className={`${table.cell} ${table.numeric}`}>
                        {fmt.dateOnly(patient.dateOfBirth)} <span className={styles.age}>· {t.patients.age(ageOn(patient.dateOfBirth, today))}</span>
                      </td>
                      <td className={`${table.cell} ${table.numeric} ${table.pushSmall}`}>{formatPhone(patient.phoneNumber)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {list.data && (
              <Pager page={page} pageSize={pageSize} shown={items.length} hasNextPage={list.data.hasNextPage} onPage={goToPage} label={t.patients.pages} />
            )}
          </>
        )}
      </section>
    </Page>
  )
}
