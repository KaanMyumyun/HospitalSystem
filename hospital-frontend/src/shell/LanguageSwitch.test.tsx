import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '../i18n/language'
import { useI18n } from '../i18n/useI18n'
import { LanguageSwitch } from './LanguageSwitch'

function Greeting() {
  const { t, fmt } = useI18n()
  return (
    <p>
      {t.common.today}, {fmt.longDate(Date.parse('2026-12-07T10:00:00Z'))}
    </p>
  )
}

describe('LanguageSwitch', () => {
  afterEach(() => {
    setLanguage('en')
    localStorage.clear()
  })

  it('switches every visible text and date in place, and remembers the choice', async () => {
    const user = userEvent.setup()
    render(
      <>
        <LanguageSwitch tone="page" />
        <Greeting />
      </>,
    )
    expect(screen.getByText('Today, Monday 7 December')).toBeTruthy()

    await user.click(screen.getByRole('radio', { name: 'Български' }))

    expect(screen.getByText('Днес, понеделник, 7 декември')).toBeTruthy()
    expect(document.documentElement.lang).toBe('bg')
    expect(localStorage.getItem('hospital-frontend-language')).toBe('bg')
    expect(screen.getByRole('radio', { name: 'Български' }).getAttribute('aria-checked')).toBe('true')
  })
})
