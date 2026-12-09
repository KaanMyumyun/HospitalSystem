import type { Page } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { longDate, mediumDate, nextWeek } from './clinic.ts'
import { choose } from './fields.ts'
import { expect, newPatient, signIn, test, uniqueName } from './fixtures.ts'
import { expectNavigationSize, expectTargetSizes, fitsTheScreen } from './ux.ts'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function expectTabBarAtTheBottom(page: Page) {
  const box = await page.getByRole('navigation', { name: 'Main navigation' }).boundingBox()
  expect(box, 'the tab bar').not.toBeNull()
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(844)
}

test("shows a doctor's day without sideways scrolling", async ({ page, seed }) => {
  const doctor = await seed.doctor()
  await signIn(page, doctor)
  await expect(page.getByRole('navigation', { name: 'Week' })).toBeVisible()
  await expectNavigationSize(page, 1)
  const navigation = await page.getByRole('navigation', { name: 'Main navigation' }).boundingBox()
  expect(navigation?.y, 'one screen needs no tab bar, so the tab sits in the top band').toBe(0)
  await fitsTheScreen(page)
  await expectTargetSizes(page, 44, 'my day on a phone')
  await expectAccessible(page, 'my day on a phone')
})

test('shows reception on a phone, with the panel in place of the week', async ({ page, seed }) => {
  const [monday = '', tuesday = ''] = nextWeek()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Nadia'))
  await seed.booking(desk, doctor, monday, '10:00', patient)
  await signIn(page, desk)

  await expectNavigationSize(page, 2)
  await expectTabBarAtTheBottom(page)
  const toolbar = page.getByRole('toolbar', { name: 'Timetable controls' })
  await choose(toolbar, 'Doctor', doctor.shownAs)
  await toolbar.getByRole('button', { name: 'Next week', exact: true }).tap()
  const visit = page.getByRole('gridcell', { name: `${longDate(monday)}, 10:00: ${patient.name}, booked`, exact: true })
  await expect(visit).toBeAttached()
  await fitsTheScreen(page)
  await expectTargetSizes(page, 44, 'reception on a phone')
  await expectAccessible(page, 'reception on a phone')

  await visit.tap()
  const details = page.getByRole('complementary', { name: 'Appointment' })
  await expect(details.getByRole('heading', { name: patient.name })).toBeVisible()
  await expect(page.getByRole('grid')).toBeHidden()
  await expect(toolbar, 'the week controls make way for the panel').toBeHidden()
  await fitsTheScreen(page)
  await expectTargetSizes(page, 44, 'a booking on a phone')
  await details.getByRole('button', { name: 'Back to week' }).tap()
  await expect(details).toBeHidden()
  await expect(page.getByRole('grid')).toBeVisible()
  await expect(toolbar).toBeVisible()

  await page.getByRole('gridcell', { name: `${longDate(tuesday)}, 09:00: open`, exact: true }).tap()
  const booking = page.getByRole('complementary', { name: 'New booking' })
  await expect(booking.getByRole('list', { name: 'Booking steps' })).toContainText(`${mediumDate(tuesday)}, 09:00`)
  await expect(page.getByRole('grid')).toBeHidden()
  await page.goBack()
  await expect(booking).toBeHidden()
  await expect(page.getByRole('grid')).toBeVisible()
})

test('lists patients on a phone and moves between screens from the tab bar', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  const tabs = page.getByRole('navigation', { name: 'Main navigation' })
  await tabs.getByRole('link', { name: 'Patients' }).tap()
  await expect(page.getByRole('heading', { name: 'Patients', level: 1 })).toBeVisible()
  await expect(tabs.getByRole('link', { name: 'Patients' })).toHaveAttribute('aria-current', 'page')
  await fitsTheScreen(page)
  await expectTargetSizes(page, 44, 'patients on a phone')
  await expectAccessible(page, 'patients on a phone')
  await tabs.getByRole('link', { name: 'Reception' }).tap()
  await expect(page.getByRole('heading', { name: 'Reception', level: 1 })).toBeVisible()
})
