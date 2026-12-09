import { useState } from 'react'
import { useDocumentTitle } from '../../app/documentTitle'
import { useI18n } from '../../i18n/useI18n'
import type { VisitStatus } from '../../lib/visit'
import { Button, IconButton, LinkButton, TextLink } from '../../ui/Button'
import { Choice, MultiToggle, Segmented, Switch } from '../../ui/Choice'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { DatePicker, DateRangePicker, type DateRange } from '../../ui/DateField'
import { LockedAction } from '../../ui/LockedAction'
import { Page, PageHeading } from '../../ui/PageHeading'
import { Pager } from '../../ui/Pager'
import { PasswordField } from '../../ui/PasswordField'
import { SearchField } from '../../ui/SearchField'
import { Select } from '../../ui/Select'
import { HazardRibbon, Kbd, Panel, StatusTag, ZoneTile } from '../../ui/Signage'
import { EmptyState, ErrorState, InlineProgress, Skeleton } from '../../ui/States'
import { StepList } from '../../ui/StepList'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import styles from './Gallery.module.css'

const statuses: VisitStatus[] = ['booked', 'notMarked', 'seen', 'noShow', 'cancelled']

export function Gallery() {
  const { t } = useI18n()
  useDocumentTitle('Gallery')
  const [confirming, setConfirming] = useState(false)
  const [date, setDate] = useState<string | null>('2026-12-08')
  const [range, setRange] = useState<DateRange | null>(null)
  const [view, setView] = useState<'week' | 'day'>('week')
  const [days, setDays] = useState<string[]>(['mon', 'tue'])
  const [choice, setChoice] = useState<string | null>('a')
  const [select, setSelect] = useState<number | null>(1)
  const [on, setOn] = useState(true)

  return (
    <Page>
      <PageHeading title="Gallery" subtitle="Every component in every state." />
      <div className={styles.sections}>
        <Panel title="Buttons">
          <div className={styles.row}>
            <Button variant="primary" icon="plus">
              Primary
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="tertiary">Tertiary</Button>
            <Button variant="destructive" icon="bin">
              Destructive
            </Button>
            <Button variant="primary" isPending>
              Pending
            </Button>
            <Button variant="secondary" isDisabled>
              Disabled
            </Button>
            <LockedAction icon="lock">Locked</LockedAction>
            <IconButton icon="close" label={t.common.close} />
            <LinkButton href={{ to: '/' }} variant="secondary" iconAfter="arrowRight">
              Link button
            </LinkButton>
            <TextLink href={{ to: '/' }}>Text link</TextLink>
          </div>
        </Panel>
        <Panel title="Signage">
          <div className={styles.row}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 0].map((hue) => (
              <ZoneTile key={hue} code={`Z${hue}`} hue={hue} />
            ))}
            {statuses.map((status) => (
              <StatusTag key={status} status={status} />
            ))}
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </div>
          <HazardRibbon>{t.shell.demoRibbon}</HazardRibbon>
        </Panel>
        <Panel title="Fields">
          <div className={styles.grid}>
            <TextField label="Text" description="With a description" />
            <TextField label="Invalid" errorMessage="Something is wrong" />
            <PasswordField label="Password" />
            <SearchField label="Search" />
            <Select label="Select" options={[{ id: 1, label: 'One' }, { id: 2, label: 'Two' }]} value={select} onChange={setSelect} />
            <DatePicker label="Date" value={date} onChange={setDate} />
            <DateRangePicker label="Range" value={range} onChange={setRange} />
          </div>
        </Panel>
        <Panel title="Choices">
          <div className={styles.row}>
            <Segmented label="View" options={[{ id: 'week', label: 'Week' }, { id: 'day', label: 'Day' }]} value={view} onChange={setView} />
            <Switch isSelected={on} onChange={setOn}>
              Switch
            </Switch>
            <MultiToggle label="Days" options={[{ id: 'mon', label: 'Mon' }, { id: 'tue', label: 'Tue' }, { id: 'wed', label: 'Wed' }]} value={days} onChange={setDays} />
          </div>
          <Choice label="Choice" options={[{ id: 'a', label: 'Option A' }, { id: 'b', label: 'Option B' }]} value={choice} onChange={setChoice} />
        </Panel>
        <Panel title="States">
          <div className={styles.grid}>
            <EmptyState title="Nothing here yet">Say what to do next.</EmptyState>
            <ErrorState message="The server did not answer." onRetry={() => undefined} />
            <Skeleton lines={3} />
            <InlineProgress label="Saving…" />
          </div>
          <Pager page={2} pageSize={50} shown={5} hasNextPage={false} onPage={() => undefined} label="Pages" />
        </Panel>
        <Panel title="Steps and overlays">
          <StepList
            label="Steps"
            steps={[
              { id: 'one', title: 'Done step', state: 'done', summary: 'Summary', onChange: () => undefined },
              { id: 'two', title: 'Current step', state: 'current', content: <p>Content</p> },
              { id: 'three', title: 'Upcoming step', state: 'upcoming' },
            ]}
          />
          <div className={styles.row}>
            <Button onPress={() => setConfirming(true)}>Open confirm</Button>
            <Button onPress={() => toast.success('Saved', { description: 'Everything went well.' })}>Success toast</Button>
            <Button onPress={() => toast.error('Could not save', { description: 'The server said no.' })}>Error toast</Button>
            <Button onPress={() => toast.info('Moved', { action: { label: t.common.undo, onAction: () => undefined } })}>Undo toast</Button>
          </div>
        </Panel>
      </div>
      <ConfirmDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title="Cancel this booking?"
        safeLabel="Keep booking"
        actionLabel="Cancel booking"
        tone="danger"
        onAction={() => setConfirming(false)}
      >
        <p>Cancelling is final.</p>
      </ConfirmDialog>
    </Page>
  )
}
