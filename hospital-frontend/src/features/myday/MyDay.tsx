import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMemo } from 'react'
import { Link, MenuTrigger } from 'react-aria-components'
import type { AppointmentDto } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { useNow } from '../../app/now'
import { useMyWeek } from '../../data/appointments'
import { useCan } from '../../data/can'
import { useMark } from '../../data/mutations'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { addDays, dayOf, mondayOf, todayKey, weekKeys } from '../../lib/calendar'
import { isMarkable, visitStatus } from '../../lib/visit'
import { Button, IconButton, LinkButton } from '../../ui/Button'
import { Menu, MenuItem, MenuPopover } from '../../ui/Menu'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pictogram } from '../../ui/Pictogram'
import { SignLabel, StatusTag } from '../../ui/Signage'
import { EmptyState, ErrorState, Skeleton } from '../../ui/States'
import { toast } from '../../ui/toastQueue'
import { countsByDay, nextVisit, nowLineIndex, unmarkedBefore, visitsOn, type NextVisit } from './model'
import styles from './MyDay.module.css'
import { PhoneLink } from '../../ui/PhoneLink'

export function MyDay() {
  const { t, fmt } = useI18n()
  useDocumentTitle(t.nav.myDay)
  const search = useSearch({ from: '/app/my-day' })
  const navigate = useNavigate({ from: '/my-day' })
  const now = useNow()
  const today = todayKey(now)
  const date = search.date ?? today
  const monday = mondayOf(date)
  const week = useMyWeek(monday)
  const isToday = date === today
  const visits = useMemo(() => visitsOn(week.data, date), [week.data, date])
  const counts = useMemo(() => countsByDay(week.data), [week.data])
  const active = visits.filter((visit) => visit.status !== 'Cancelled')
  const seen = visits.filter((visit) => visit.status === 'Completed').length
  const next = isToday ? nextVisit(visits, now) : null
  const unmarked = unmarkedBefore(visits, now)
  const nowIndex = isToday ? nowLineIndex(visits, now) : -1
  const day = dayOf(date)
  const go = (key: string | undefined) => void navigate({ to: '/my-day', search: { date: key === today ? undefined : key } })

  return (
    <Page width="narrow">
      <PageHeading
        title={t.nav.myDay}
        eyebrow={fmt.relativeDay(day, now) ?? fmt.weekdayLong(day)}
        subtitle={
          week.data ? (
            <span>
              <strong className={styles.subtitleStrong}>{fmt.longDate(day)}</strong> · {t.myDay.summary(active.length, seen)}
            </span>
          ) : (
            fmt.longDate(day)
          )
        }
      />

      <nav className={styles.weekNav} aria-label={t.myDay.weekLabel}>
        <IconButton icon="chevronLeft" label={t.myDay.previousWeek} variant="secondary" className={styles.previousWeek} onPress={() => go(addDays(date, -7))} />
        <ol className={styles.strip}>
          {weekKeys(monday).map((key) => {
            const count = counts.get(key) ?? 0
            const keyDay = dayOf(key)
            return (
              <li key={key}>
                <Link
                  className={styles.stripDay}
                  href={{ to: '/my-day', search: { date: key === today ? undefined : key } }}
                  aria-current={key === date ? 'date' : undefined}
                  data-today={key === today || undefined}
                >
                  <span className="visually-hidden">
                    {`${fmt.longDate(keyDay)}${key === today ? `, ${t.common.today}` : ''}: ${t.myDay.patients(count)}`}
                  </span>
                  <span className={styles.stripWeekday} aria-hidden="true">
                    {fmt.weekdayShort(keyDay)}
                  </span>
                  <span className={styles.stripDate} aria-hidden="true">
                    {fmt.dayOfMonth(keyDay)}
                  </span>
                  <span className={styles.stripCount} data-empty={count === 0 || undefined} aria-hidden="true">
                    {week.data ? fmt.number(count) : '·'}
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
        <IconButton icon="chevronRight" label={t.myDay.nextWeek} variant="secondary" className={styles.nextWeek} onPress={() => go(addDays(date, 7))} />
        {!isToday && (
          <LinkButton size="sm" variant="secondary" icon="today" className={styles.todayLink} href={{ to: '/my-day', search: {} }}>
            {t.common.today}
          </LinkButton>
        )}
      </nav>

      {week.isPending ? (
        <Skeleton lines={5} label={t.myDay.loading} />
      ) : week.error && !week.data ? (
        <ErrorState message={describeError(week.error)} onRetry={() => void week.refetch()} />
      ) : (
        <>
          {isToday && active.length > 0 && <NextSign next={next} />}

          {unmarked.length > 0 && (
            <p className={styles.attention} role="status">
              <Pictogram name="alert" />
              {t.myDay.unmarked(unmarked.length)}
            </p>
          )}

          {visits.length === 0 ? (
            <EmptyState icon="calendar" title={isToday ? t.myDay.emptyToday : t.myDay.emptyDay(fmt.longDate(day))}>
              {t.myDay.emptyHint}
            </EmptyState>
          ) : (
            <section aria-labelledby="my-day-visits">
              <h2 id="my-day-visits" className="visually-hidden">
                {t.myDay.visitsTitle}
              </h2>
              <ol className={styles.timeline}>
                {visits.map((visit, index) => (
                  <VisitRow
                    key={visit.appointmentId}
                    visit={visit}
                    now={now}
                    isNext={next?.appointment.appointmentId === visit.appointmentId}
                    nowLine={index === nowIndex ? fmt.time(now) : null}
                  />
                ))}
                {nowIndex === visits.length && (
                  <li className={styles.nowLine} aria-hidden="true">
                    <span className={styles.nowLabel}>{fmt.time(now)}</span>
                  </li>
                )}
              </ol>
            </section>
          )}
          <p className={styles.footnote}>{t.myDay.footnote}</p>
        </>
      )}
    </Page>
  )
}

function NextSign({ next }: { next: NextVisit }) {
  const { t, fmt } = useI18n()
  if (!next) {
    return (
      <section className={styles.sign} data-state="done" aria-labelledby="next-sign">
        <SignLabel>{t.myDay.nextLabel}</SignLabel>
        <p id="next-sign" className={styles.signName}>
          {t.myDay.allDone}
        </p>
      </section>
    )
  }
  const start = new Date(next.appointment.appointmentTime)
  return (
    <section className={styles.sign} data-state={next.started ? 'now' : 'next'} aria-labelledby="next-sign">
      <SignLabel className={styles.signLabel}>{next.started ? t.myDay.nowLabel : t.myDay.nextLabel}</SignLabel>
      <div className={styles.signBody}>
        <p id="next-sign" className={styles.signName}>
          {next.appointment.patientName}
        </p>
        <p className={styles.signWhen}>
          <span className={styles.signTime}>{fmt.time(start)}</span>
          <span className={styles.signCountdown}>{next.started ? t.myDay.startedAgo(next.minutes) : t.myDay.startsIn(next.minutes)}</span>
        </p>
      </div>
    </section>
  )
}

function VisitRow({ visit, now, isNext, nowLine }: { visit: AppointmentDto; now: number; isNext: boolean; nowLine: string | null }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const mark = useMark()
  const start = new Date(visit.appointmentTime)
  const status = visitStatus(visit, now)
  const markable = isMarkable(visit, now)

  const setStatus = async (next: 'Completed' | 'NoShow') => {
    try {
      await mark.mutateAsync({ appointment: visit, status: next })
      toast.success(next === 'Completed' ? t.appointment.markedSeen(visit.patientName) : t.appointment.markedNoShow(visit.patientName))
    } catch (failure) {
      toast.error(t.appointment.markFailed, { description: describeError(failure) })
    }
  }

  return (
    <>
      {nowLine && (
        <li className={styles.nowLine} aria-hidden="true">
          <span className={styles.nowLabel}>{nowLine}</span>
        </li>
      )}
      <li className={styles.visit} data-status={status} data-next={isNext || undefined}>
        <time className={styles.time} dateTime={visit.appointmentTime}>
          {fmt.time(start)}
        </time>
        <div className={styles.who}>
          <span className={styles.name}>{visit.patientName}</span>
          <PhoneLink number={visit.patientPhoneNumber} className={styles.phone} />
        </div>
        <div className={styles.state}>
          <StatusTag status={status} />
        </div>
        <div className={styles.actions}>
          {markable && can.markVisits && visit.status === 'Scheduled' && (
            <>
              <Button
                className={styles.markButton}
                variant={isNext ? 'primary' : 'secondary'}
                icon="check"
                onPress={() => void setStatus('Completed')}
                isPending={mark.isPending && mark.variables?.status === 'Completed'}
                isDisabled={mark.isPending}
                aria-label={t.myDay.markSeen(visit.patientName)}
              >
                {t.appointment.seen}
              </Button>
              <Button
                className={styles.markButton}
                variant="secondary"
                icon="ban"
                onPress={() => void setStatus('NoShow')}
                isPending={mark.isPending && mark.variables?.status === 'NoShow'}
                isDisabled={mark.isPending}
                aria-label={t.myDay.markNoShow(visit.patientName)}
              >
                {t.appointment.noShow}
              </Button>
            </>
          )}
          {markable && can.markVisits && (visit.status === 'Completed' || visit.status === 'NoShow') && (
            <MenuTrigger>
              <Button variant="tertiary" size="sm" icon="pencil" isPending={mark.isPending} aria-label={t.myDay.changeMark(visit.patientName)}>
                {t.appointment.changeMark}
              </Button>
              <MenuPopover>
                <Menu aria-label={t.myDay.changeMark(visit.patientName)} onAction={(key) => void setStatus(key === 'seen' ? 'Completed' : 'NoShow')}>
                  {visit.status !== 'Completed' ? (
                    <MenuItem id="seen" icon="check">
                      {t.appointment.markAsSeen}
                    </MenuItem>
                  ) : null}
                  {visit.status !== 'NoShow' ? (
                    <MenuItem id="no-show" icon="ban">
                      {t.appointment.markAsNoShow}
                    </MenuItem>
                  ) : null}
                </Menu>
              </MenuPopover>
            </MenuTrigger>
          )}
        </div>
      </li>
    </>
  )
}
