import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Choice, MultiToggle } from './Choice'

function Cards() {
  const [value, setValue] = useState<'desk' | 'doctor' | null>(null)
  return (
    <Choice
      label="Role"
      layout="cards"
      value={value}
      onChange={setValue}
      options={[
        { id: 'desk', label: 'Front desk', description: 'Books and moves visits.' },
        { id: 'doctor', label: 'Doctor', description: 'Sees their own day.' },
      ]}
    />
  )
}

describe('Choice', () => {
  it('names each card by its label and describes it with the help text', async () => {
    const user = userEvent.setup()
    render(<Cards />)
    const doctor = screen.getByRole('radio', { name: 'Doctor' })
    expect(doctor.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(doctor.getAttribute('aria-describedby')?.split(' ')[0] ?? '')?.textContent).toBe('Sees their own day.')
    await user.click(screen.getByText('Doctor'))
    expect((doctor as HTMLInputElement).checked).toBe(true)
  })

  it('names day toggles by the full day while showing the short one', () => {
    render(
      <MultiToggle
        label="Days"
        value={['Monday']}
        onChange={() => {}}
        options={[
          { id: 'Monday', label: 'Mon', title: 'Monday' },
          { id: 'Tuesday', label: 'Tue', title: 'Tuesday' },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: 'Monday' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Tuesday' }).getAttribute('aria-pressed')).toBe('false')
  })
})
