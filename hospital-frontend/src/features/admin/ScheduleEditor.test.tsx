import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { scheduleProblems, type ScheduleDraft } from '../../lib/scheduleRules'
import { defaultDraft } from './scheduleDraft'
import { ScheduleEditor } from './ScheduleEditor'

function Harness({ initial = defaultDraft }: { initial?: ScheduleDraft }) {
  const [draft, setDraft] = useState(initial)
  const problems = scheduleProblems(draft)
  return <ScheduleEditor draft={draft} onChange={setDraft} problems={Object.keys(problems).length > 0 ? problems : null} />
}

describe('ScheduleEditor', () => {
  it('previews how many appointments fit, with the break taken out', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByText('15 appointments a day, 5 days a week')).toBeTruthy()
    expect(screen.getByRole('img', { name: /Working day/ })).toBeTruthy()

    await user.click(screen.getByRole('switch', { name: 'Daily break' }))
    expect(screen.getByText('16 appointments a day, 5 days a week')).toBeTruthy()
  })

  it('says at once when the slots do not divide the day', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('radio', { name: '45 min' }))
    expect(screen.getByRole('alert').textContent).toBe('The working day must divide evenly into slots of this length.')
    expect(screen.getByText('No appointments fit these hours yet.')).toBeTruthy()

    await user.click(screen.getByRole('radio', { name: '60 min' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('7 appointments a day, 5 days a week')).toBeTruthy()
  })

  it('asks for at least one working day', async () => {
    const user = userEvent.setup()
    render(<Harness initial={{ ...defaultDraft, workingDays: ['Monday'] }} />)
    expect(screen.getByText('15 appointments a day, 1 day a week')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Monday' }))
    expect(screen.getByRole('alert').textContent).toBe('Pick at least one working day.')
  })
})
