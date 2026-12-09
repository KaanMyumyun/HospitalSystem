import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { I18nRoot } from '../i18n/I18nRoot'
import { DateField } from './DateField'

function Harness({ onValue }: { onValue: (value: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null)
  return (
    <I18nRoot>
      <DateField
        label="Date of birth"
        value={value}
        onChange={(next) => {
          onValue(next)
          setValue(next)
        }}
      />
    </I18nRoot>
  )
}

describe('DateField', () => {
  it('keeps the day and month while the year is typed digit by digit', async () => {
    const user = userEvent.setup()
    const values: (string | null)[] = []
    render(<Harness onValue={(value) => values.push(value)} />)

    await user.click(screen.getAllByRole('spinbutton')[0]!)
    await user.keyboard('02041980')

    const segments = screen.getAllByRole('spinbutton').map((segment) => segment.getAttribute('aria-valuetext'))
    expect(segments).toEqual(['02', '04 – April', '1980'])
    expect(values.at(-1)).toBe('1980-04-02')
  })
})
