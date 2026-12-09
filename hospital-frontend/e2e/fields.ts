import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

function digitsOf(date: string) {
  const [year = '', month = '', day = ''] = date.split('-')
  return `${day}${month}${year}`
}

export async function typeDate(scope: Page | Locator, label: string, date: string) {
  const field = scope.getByRole('group', { name: label, exact: true })
  await field.getByRole('spinbutton').first().click()
  await field.page().keyboard.type(digitsOf(date))
}

export async function typeDateRange(scope: Page | Locator, label: string, first: string, last: string) {
  const field = scope.getByRole('group', { name: label, exact: true })
  await field.getByRole('spinbutton').first().click()
  await field.page().keyboard.type(digitsOf(first) + digitsOf(last))
}

export async function choose(scope: Page | Locator, label: string, option: string | RegExp) {
  await scope.getByRole('button', { name: new RegExp(`${label}$`) }).click()
  const page = 'page' in scope ? scope.page() : scope
  await page.getByRole('listbox', { name: label, exact: true }).getByRole('option', { name: option, exact: typeof option === 'string' }).click()
}

export async function pickRadio(scope: Page | Locator, group: string, option: string) {
  const radios = scope.getByRole('radiogroup', { name: group, exact: true })
  await radios.getByText(option, { exact: true }).click()
  await expect(radios.getByRole('radio', { name: option, exact: true })).toBeChecked()
}
