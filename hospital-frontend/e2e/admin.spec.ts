import type { Page } from '@playwright/test'
import { personName } from '../src/lib/names.ts'
import { expectAccessible } from './axe.ts'
import { addDays, clinicToday, mediumDate } from './clinic.ts'
import { choose, pickRadio, typeDateRange } from './fields.ts'
import { expect, go, newPatient, signIn, test, toast, uniqueName } from './fixtures.ts'
import type { Doctor } from './fixtures.ts'
import { admin } from './settings.ts'
import { expectOnePrimaryPerRegion, expectTargetSizes } from './ux.ts'

async function openDoctor(page: Page, doctor: Doctor, tab: 'Details' | 'Hours' | 'Time off') {
  await go(page, 'Doctors')
  await page.getByRole('searchbox', { name: 'Find a doctor' }).fill(doctor.name)
  await page.getByRole('table', { name: 'Doctors' }).getByRole('link', { name: doctor.shownAs, exact: true }).click()
  const sheet = page.getByRole('dialog', { name: doctor.shownAs })
  await sheet.getByRole('tab', { name: tab }).click()
  await expect(sheet.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true')
  return sheet
}

async function addTimeOff(page: Page, doctor: Doctor, firstDay: string, lastDay: string, reason: string) {
  const sheet = page.getByRole('dialog', { name: doctor.shownAs })
  const form = sheet.getByRole('form', { name: 'Add time off' })
  await typeDateRange(form, 'Dates', firstDay, lastDay)
  await form.getByRole('textbox', { name: /^Reason/ }).fill(reason)
  await form.getByRole('button', { name: 'Add time off' }).click()
}

test("edits a doctor's break in the doctor sheet", async ({ page, seed }) => {
  const doctor = await seed.doctor()
  await signIn(page, admin)
  const sheet = await openDoctor(page, doctor, 'Hours')

  await expect(sheet).toContainText('14 appointments a day, 7 days a week')
  await expectAccessible(page, 'the hours tab')
  await expectOnePrimaryPerRegion(page, 'the hours tab')
  await choose(sheet, 'Break from', '12:30')
  await choose(sheet, 'Break until', '13:30')
  await sheet.getByRole('button', { name: 'Save hours' }).click()
  await expect(toast(page, `Working hours saved for ${doctor.shownAs}`)).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  const again = await openDoctor(page, doctor, 'Hours')
  await expect(again.getByRole('button', { name: /Break from$/ })).toContainText('12:30')
  await expect(again.getByRole('button', { name: /Break until$/ })).toContainText('13:30')
})

test('checks slot length and days the way the API does', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  await signIn(page, admin)
  const sheet = await openDoctor(page, doctor, 'Hours')

  await choose(sheet, 'Ends', '16:00')
  await pickRadio(sheet, 'Slot length', '45 min')
  await expect(sheet.getByRole('alert')).toHaveText('The working day must divide evenly into slots of this length.')
  await pickRadio(sheet, 'Slot length', '30 min')
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
    await sheet.getByRole('button', { name: day, exact: true }).click()
  }
  await expect(sheet.getByRole('alert')).toHaveText('Pick at least one working day.')
  await expectAccessible(page, 'the hours tab with problems')
  await sheet.getByRole('button', { name: 'Save hours' }).click()
  await expect(sheet).toBeVisible()
  await expect(toast(page, `Working hours saved for ${doctor.shownAs}`)).toBeHidden()
})

test('adds time off and removes it again', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const firstDay = addDays(clinicToday(), 20)
  const lastDay = addDays(firstDay, 1)
  await signIn(page, admin)
  const sheet = await openDoctor(page, doctor, 'Time off')
  await expect(sheet).toContainText('No time off planned')

  await sheet.getByRole('button', { name: 'Add time off' }).click()
  await expect(sheet.getByRole('group', { name: 'Dates' }).getByRole('spinbutton').first()).toBeFocused()
  await addTimeOff(page, doctor, firstDay, lastDay, 'Training')
  await expect(toast(page, new RegExp(`^${doctor.shownAs} is away `))).toBeVisible()
  const entry = sheet.getByRole('listitem').filter({ hasText: 'Training' })
  await expect(entry).toContainText('2 days')
  await expectAccessible(page, 'the time off tab')

  await entry.getByRole('button', { name: /^Remove time off / }).click()
  await expect(toast(page, /^Time off .+ removed$/)).toBeVisible()
  await expect(sheet).toContainText('No time off planned')
})

test('lists the bookings time off would cancel, and cancels them only when told to', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const day = addDays(clinicToday(), 3)
  const patient = newPatient(uniqueName('Elena'))
  await seed.booking(desk, doctor, day, '10:00', patient)
  await signIn(page, admin)
  const sheet = await openDoctor(page, doctor, 'Time off')

  await addTimeOff(page, doctor, day, day, 'Conference')
  const affected = page.getByRole('alertdialog', { name: `Add time off for ${doctor.shownAs}?` })
  const list = affected.getByRole('list', { name: 'Bookings that would be cancelled' })
  await expect(list).toContainText(mediumDate(day))
  await expect(list).toContainText('10:00')
  await expect(list).toContainText(doctor.shownAs)
  await expect(list).toContainText(`Patient ${patient.name.slice(0, 1).toUpperCase()}`)
  await expect(affected.getByRole('button', { name: 'Keep the bookings' })).toBeFocused()
  await expectAccessible(page, 'the affected bookings dialog')
  await affected.getByRole('button', { name: 'Keep the bookings' }).click()
  await expect(affected).toBeHidden()
  await expect(sheet).toContainText('No time off planned')

  await sheet.getByRole('form', { name: 'Add time off' }).getByRole('button', { name: 'Add time off' }).click()
  await affected.getByRole('button', { name: 'Cancel 1 booking and save' }).click()
  await expect(affected.getByRole('alert')).toBeVisible()
  await pickRadio(affected, 'Reason given to the patients', 'Doctor is unavailable')
  await affected.getByRole('button', { name: 'Cancel 1 booking and save' }).click()
  await expect(toast(page, new RegExp(`^${doctor.shownAs} is away `))).toBeVisible()
  await expect(affected).toBeHidden()
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Conference' })).toBeVisible()
})

test('adds a doctor with the wizard: a new account, a new department and hours', async ({ page }) => {
  const department = uniqueName('Neurology')
  const name = uniqueName('doctor')
  const shownAs = personName(name)
  await signIn(page, admin)
  await go(page, 'Doctors')
  await page.getByRole('link', { name: 'Add a doctor' }).click()
  await expect(page.getByRole('heading', { name: 'Add a doctor', level: 1 })).toBeVisible()
  const steps = page.getByRole('list', { name: 'Steps to add a doctor' })

  await steps.getByRole('button', { name: 'Create account' }).click()
  const username = steps.getByRole('textbox', { name: 'Username' })
  await expect(username).toBeFocused()
  await expect(username).toHaveAttribute('aria-invalid', 'true')
  await username.fill(name)
  await expectAccessible(page, 'the wizard account step')
  await steps.getByRole('button', { name: 'Create account' }).click()
  await expect(toast(page, `Account ${shownAs} created`)).toBeVisible()

  await pickRadio(steps, 'Department', 'A new department')
  await steps.getByRole('textbox', { name: 'Department name' }).fill(department)
  await steps.getByRole('button', { name: `Make ${shownAs} a doctor` }).click()
  await expect(toast(page, `${shownAs} is now a doctor in ${department}`)).toBeVisible()

  await expect(steps).toContainText('appointments a day')
  await expectAccessible(page, 'the wizard hours step')
  await steps.getByRole('button', { name: 'Save working hours' }).click()
  await expect(page.getByText(`${shownAs} is ready and can be booked.`)).toBeVisible()
  await expect(page.getByText('Temporary password')).toBeVisible()
  await expectAccessible(page, 'the wizard done step')
  await expectTargetSizes(page, 32, 'the wizard done step')

  await page.getByRole('link', { name: 'Open the doctor' }).click()
  const sheet = page.getByRole('dialog', { name: shownAs })
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(department)
})

test('closes a department after asking about its bookings', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await seed.booking(desk, doctor, addDays(clinicToday(), 2), '11:00', newPatient(uniqueName('Ivo')))
  await signIn(page, admin)
  await go(page, 'Departments')
  await expectAccessible(page, 'departments')
  await expectTargetSizes(page, 32, 'departments')

  const card = page.getByRole('listitem', { name: doctor.department, exact: true })
  await card.getByRole('button', { name: 'Close department' }).click()
  const affected = page.getByRole('alertdialog', { name: `Close ${doctor.department}?` })
  await expect(affected.getByRole('list', { name: 'Bookings that would be cancelled' }).getByRole('listitem')).toHaveCount(1)
  await affected.getByRole('button', { name: 'Keep it open' }).click()
  await expect(affected).toBeHidden()
  await expect(card).not.toContainText('Closed')

  await card.getByRole('button', { name: 'Close department' }).click()
  await pickRadio(affected, 'Reason given to the patients', 'Department is closing')
  await affected.getByRole('button', { name: 'Cancel 1 booking and save' }).click()
  await expect(toast(page, `${doctor.department} closed`)).toBeVisible()
  await expect(card).toContainText('Closed')
  await expect(card.getByRole('button', { name: 'Reopen department' })).toBeVisible()
})

test('creates a staff account and gives it a role', async ({ page }) => {
  const name = uniqueName('desk')
  const shownAs = personName(name)
  await signIn(page, admin)
  await go(page, 'Staff')

  await page.getByRole('button', { name: 'New account' }).click()
  const create = page.getByRole('dialog', { name: 'New account' })
  await create.getByRole('textbox', { name: 'Username' }).fill(name)
  await create.getByRole('button', { name: 'Create account' }).click()
  const created = page.getByRole('dialog', { name: `${shownAs} can sign in` })
  await expect(created.getByText('Temporary password')).toBeVisible()
  await expectAccessible(page, 'the new account password')
  await created.getByRole('button', { name: 'Done' }).click()
  await expect(created).toBeHidden()

  await page.getByRole('searchbox', { name: 'Find an account' }).fill(name)
  const row = page.getByRole('table', { name: 'Staff accounts' }).getByRole('row').filter({ hasText: shownAs })
  await expect(row).toContainText('Waiting for a role')
  await row.getByRole('button', { name: `Change role for ${shownAs}` }).click()
  const roles = page.getByRole('dialog', { name: 'Change role' })
  await expectAccessible(page, 'the role sheet')
  await pickRadio(roles, 'Role', 'Front desk')
  await roles.getByRole('button', { name: 'Save role' }).click()
  await expect(toast(page, `${shownAs} is now: Front desk`)).toBeVisible()
  await expect(row).toContainText('Front desk')
  await expectTargetSizes(page, 32, 'staff')
  await expectOnePrimaryPerRegion(page, 'staff')
})

test('opens the overview and the audit log', async ({ page, seed }) => {
  await seed.account('waiting')
  await signIn(page, admin)
  await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible()
  const attention = page.getByRole('region', { name: 'Needs attention' })
  await expect(attention.getByRole('heading', { name: 'Accounts waiting for a role' })).toBeVisible()
  await expectAccessible(page, 'the overview')
  await expectTargetSizes(page, 32, 'the overview')
  await expectOnePrimaryPerRegion(page, 'the overview')

  await go(page, 'Audit log')
  await page.getByRole('searchbox', { name: 'Search the log' }).fill('CreateUser')
  await expect(page.getByRole('main')).toContainText('created an account')
  await expectAccessible(page, 'the audit log')
  await expectTargetSizes(page, 32, 'the audit log')
})
