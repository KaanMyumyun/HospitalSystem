import type { Page } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { mediumDate, nextWeek } from './clinic.ts'
import { addPatients } from './database.ts'
import { expect, go, newPatient, signIn, test, toast, uniqueName } from './fixtures.ts'
import { expectOnePrimaryPerRegion, expectTargetSizes } from './ux.ts'

async function timeToHeading(page: Page, link: string, heading: string) {
  return page.evaluate(
    ([linkText, headingText]) =>
      new Promise<number>((resolve, reject) => {
        const target = [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')].find((item) => item.textContent?.trim() === linkText)
        if (!target) {
          reject(new Error(`No link named ${linkText}`))
          return
        }
        const shown = () => document.querySelector('h1')?.textContent?.includes(headingText) ?? false
        const start = performance.now()
        const giveUp = window.setTimeout(() => {
          observer.disconnect()
          reject(new Error(`${headingText} did not appear`))
        }, 5_000)
        const observer = new MutationObserver(() => {
          if (!shown()) return
          observer.disconnect()
          window.clearTimeout(giveUp)
          requestAnimationFrame(() => resolve(performance.now() - start))
        })
        observer.observe(document.body, { subtree: true, childList: true, characterData: true })
        target.click()
      }),
    [link, heading] as const,
  )
}

test('pages through a long search', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  const prefix = uniqueName('Paging')
  await addPatients(prefix, 55)
  await signIn(page, desk)
  await go(page, 'Patients')

  await page.getByRole('searchbox', { name: 'Find a patient' }).fill(prefix)
  const table = page.getByRole('table', { name: `Patients matching “${prefix}”` })
  await expect(table.getByRole('link', { name: new RegExp(prefix) })).toHaveCount(50)
  const pages = page.getByRole('navigation', { name: 'Patient pages' })
  await expect(pages.getByText('1–50', { exact: true })).toBeVisible()
  await expect(pages.getByRole('button', { name: 'Previous' })).toBeDisabled()
  await expectAccessible(page, 'the patient list')
  await expectTargetSizes(page, 32, 'the patient list')
  await expectOnePrimaryPerRegion(page, 'the patient list')

  await pages.getByRole('button', { name: 'Next' }).click()
  await expect(pages.getByText('51–55 of 55', { exact: true })).toBeVisible()
  await expect(table.getByRole('link', { name: new RegExp(prefix) })).toHaveCount(5)
  await expect(pages.getByRole('button', { name: 'Next' })).toBeDisabled()
  expect(new URL(page.url()).hash).toContain('page=2')
})

test('finds a record from the search bar, corrects the phone and books another visit from it', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Maria'))
  const [monday = ''] = nextWeek()
  await seed.booking(desk, doctor, monday, '09:30', patient)
  await signIn(page, desk)

  await page.keyboard.press('/')
  const search = page.getByRole('combobox', { name: 'Search patients, doctors and screens' })
  await expect(search).toBeFocused()
  await search.fill(patient.name)
  await page.getByRole('option', { name: new RegExp(patient.name) }).click()

  await expect(page.getByRole('heading', { name: patient.name, level: 1 })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link', { name: 'Patients' })).toBeVisible()
  const upcoming = page.getByRole('region', { name: 'Upcoming visits' })
  await expect(upcoming).toContainText(doctor.shownAs)
  await expect(upcoming.getByRole('link', { name: `Open the visit on ${mediumDate(monday)}, 09:30 in Reception` })).toBeVisible()
  await expectAccessible(page, 'the patient record')
  await expectTargetSizes(page, 32, 'the patient record')
  await expectOnePrimaryPerRegion(page, 'the patient record')

  await page.getByRole('button', { name: 'Edit details' }).click()
  const sheet = page.getByRole('dialog', { name: 'Edit patient details' })
  await sheet.getByRole('textbox', { name: 'Phone' }).fill('')
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  await expect(sheet.getByRole('textbox', { name: 'Phone' })).toBeFocused()
  await expectAccessible(page, 'the edit sheet with an error')
  await sheet.getByRole('textbox', { name: 'Phone' }).fill('0888765432')
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, `${patient.name}'s details saved`)).toBeVisible()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('main')).toContainText('0888 765 432')

  await upcoming.getByRole('link', { name: `Open the visit on ${mediumDate(monday)}, 09:30 in Reception` }).click()
  await expect(page.getByRole('complementary', { name: 'Appointment' }).getByRole('heading', { name: patient.name })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: patient.name, level: 1 })).toBeVisible()

  await page.getByRole('link', { name: 'Book a visit' }).click()
  const booking = page.getByRole('complementary', { name: 'New booking' })
  await expect(booking.getByRole('list', { name: 'Booking steps' })).toContainText(patient.name)
  await expect(booking.getByRole('region', { name: 'Earliest openings' })).toBeVisible()
})

test('opens a cached patient record in under 400 ms', async ({ page, seed }) => {
  test.skip(Boolean(process.env.CI), 'timing is checked on a developer machine only')
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Speedy'))
  const [monday = ''] = nextWeek()
  await seed.booking(desk, doctor, monday, '11:00', patient)
  await signIn(page, desk)
  await go(page, 'Patients')
  await page.getByRole('searchbox', { name: 'Find a patient' }).fill(patient.name)
  const link = page.getByRole('link', { name: patient.name, exact: true })
  await link.click()
  await expect(page.getByRole('heading', { name: patient.name, level: 1 })).toBeVisible()

  const times: number[] = []
  for (let run = 0; run < 5; run++) {
    await page.goBack()
    await expect(link).toBeVisible()
    times.push(await timeToHeading(page, patient.name, patient.name))
  }
  const sorted = [...times].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] ?? Infinity
  expect(median, `opening the record took ${times.map((time) => Math.round(time)).join(', ')} ms`).toBeLessThan(400)
})
