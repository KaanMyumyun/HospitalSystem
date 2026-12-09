import type { Locator, Page } from '@playwright/test'
import { personName } from '../src/lib/names.ts'
import { expectAccessible } from './axe.ts'
import { addDays, clinicToday, longDate, mediumDate, nextWeek } from './clinic.ts'
import { choose, pickRadio, typeDate } from './fields.ts'
import { expect, go, newPatient, signIn, test, toast, uniqueName } from './fixtures.ts'
import type { Doctor } from './fixtures.ts'
import { expectOnePrimaryPerRegion, expectTargetSizes } from './ux.ts'

function week() {
  const [monday = '', tuesday = '', wednesday = ''] = nextWeek()
  return { monday, tuesday, wednesday }
}

async function chooseDoctor(page: Page, doctor: Doctor) {
  await page
    .getByRole('navigation', { name: 'Doctors' })
    .getByRole('link', { name: new RegExp(`^${doctor.shownAs}`) })
    .click()
  await expect(page.getByRole('region', { name: `Week of ${doctor.shownAs}` })).toBeVisible()
}

async function showNextWeek(page: Page, doctor: Doctor) {
  await chooseDoctor(page, doctor)
  await page.getByRole('button', { name: 'Next week', exact: true }).click()
  await expect(slot(page, nextWeek()[0] ?? '', '09:00', /(?!loading$).+/)).toBeVisible()
}

function slot(scope: Page | Locator, date: string, time: string, shows: string | RegExp) {
  const where = `${longDate(date)}, ${time}: `
  return scope.getByRole('gridcell', {
    name: typeof shows === 'string' ? `${where}${shows}` : new RegExp(`^${where}${shows.source}$`),
    exact: typeof shows === 'string',
  })
}

function inspector(page: Page, name: 'New booking' | 'Appointment' | 'This week') {
  return page.getByRole('complementary', { name, exact: true })
}

async function timeTo(page: Page, button: string, cell: string) {
  return page.evaluate(
    ([buttonName, cellName]) =>
      new Promise<number>((resolve, reject) => {
        const target = [...document.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === buttonName)
        if (!target) {
          reject(new Error(`No button named ${buttonName}`))
          return
        }
        const shown = () => [...document.querySelectorAll('[role="gridcell"]')].some((item) => item.getAttribute('aria-label') === cellName)
        const start = performance.now()
        const giveUp = window.setTimeout(() => {
          observer.disconnect()
          reject(new Error(`${cellName} did not appear`))
        }, 5_000)
        const observer = new MutationObserver(() => {
          if (!shown()) return
          observer.disconnect()
          window.clearTimeout(giveUp)
          requestAnimationFrame(() => resolve(performance.now() - start))
        })
        observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label'] })
        target.click()
      }),
    [button, cell] as const,
  )
}

test('shows the week in clinic time, with the break and a day away', async ({ page, seed }) => {
  const { monday, tuesday, wednesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await seed.booking(desk, doctor, monday, '10:00', newPatient('Elena Dimitrova'))
  await seed.timeOff(doctor, wednesday, wednesday, 'Conference')

  await signIn(page, desk)
  await showNextWeek(page, doctor)

  await expect(slot(page, monday, '10:00', 'Elena Dimitrova, booked')).toBeVisible()
  await expect(slot(page, monday, '12:30', 'break')).toHaveAttribute('aria-disabled', 'true')
  await expect(slot(page, wednesday, '10:00', 'away, Conference')).toHaveAttribute('aria-disabled', 'true')
  await expect(slot(page, tuesday, '09:00', 'open')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: `${longDate(wednesday)}, Away`, exact: true })).toBeVisible()
  await expect(inspector(page, 'This week')).toBeVisible()

  await expectAccessible(page, 'the week, light')
  await expectTargetSizes(page, 32, 'the week')
  await expectOnePrimaryPerRegion(page, 'the week')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectAccessible(page, 'the week, dark')
})

test('books a patient on file from an open slot, then cancels with a reason', async ({ page, seed }) => {
  const { monday, tuesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Georgi'))
  await seed.booking(desk, doctor, monday, '10:00', patient)

  await signIn(page, desk)
  await showNextWeek(page, doctor)
  await slot(page, tuesday, '09:00', 'open').click()
  const booking = inspector(page, 'New booking')
  await expect(booking.getByRole('list', { name: 'Booking steps' })).toContainText(`${mediumDate(tuesday)}, 09:00`)
  await booking.getByRole('combobox', { name: 'Patient' }).fill(patient.name)
  await page.getByRole('option', { name: new RegExp(patient.name) }).click()
  await expectAccessible(page, 'the booking panel')
  await expectOnePrimaryPerRegion(page, 'the booking panel')
  await booking.getByRole('button', { name: 'Book 09:00' }).click()
  await expect(toast(page, `${patient.name} booked for ${mediumDate(tuesday)}, 09:00`)).toBeVisible()

  const pane = inspector(page, 'Appointment')
  await expect(pane.getByRole('heading', { name: patient.name })).toBeVisible()
  await expect(pane.getByRole('region', { name: 'Booking history' })).toContainText(`${personName(desk.name)} booked`)
  await expect(slot(page, tuesday, '09:00', `${patient.name}, booked`)).toHaveAttribute('aria-selected', 'true')
  await expectAccessible(page, 'the appointment panel')

  await pane.getByRole('button', { name: 'Cancel booking' }).click()
  const cancellation = page.getByRole('alertdialog', { name: `Cancel ${patient.name}'s booking?` })
  await expect(cancellation.getByRole('button', { name: 'Keep booking' })).toBeFocused()
  await cancellation.getByRole('button', { name: 'Cancel booking' }).click()
  await expect(cancellation.getByRole('alert')).toBeVisible()
  await expectAccessible(page, 'the cancel dialog')
  await pickRadio(cancellation, 'Why is it cancelled?', 'Patient asked to cancel')
  await cancellation.getByRole('button', { name: 'Cancel booking' }).click()
  await expect(toast(page, `${patient.name}'s booking cancelled`)).toBeVisible()
  await expect(cancellation).toBeHidden()
  await expect(pane.getByRole('region', { name: 'Booking history' })).toContainText(`${personName(desk.name)} cancelled`)
  await expect(slot(page, tuesday, '09:00', 'open')).toHaveAccessibleDescription(`Cancelled booking: ${patient.name}`)
  await expectAccessible(page, 'the week with a cancelled booking')
})

test('moves a booking to another doctor and week, then undoes it', async ({ page, seed }) => {
  const [monday = ''] = nextWeek()
  const tuesdayAfter = addDays(monday, 8)
  const doctor = await seed.doctor()
  const otherDoctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient('Elena Dimitrova')
  await seed.booking(desk, doctor, monday, '10:00', patient)

  await signIn(page, desk)
  await showNextWeek(page, doctor)
  await slot(page, monday, '10:00', 'Elena Dimitrova, booked').click()
  await inspector(page, 'Appointment').getByRole('button', { name: 'Move' }).click()
  await expect(page.getByRole('status').filter({ hasText: `Moving ${patient.name} (${mediumDate(monday)}, 10:00)` })).toBeVisible()

  await chooseDoctor(page, otherDoctor)
  await page.getByRole('button', { name: 'Next week', exact: true }).click()
  await slot(page, tuesdayAfter, '11:00', 'open, move here').click()
  const confirm = page.getByRole('dialog', { name: `Move ${patient.name}?` })
  await expect(confirm).toContainText(`${mediumDate(monday)}, 10:00`)
  await expect(confirm).toContainText(`${mediumDate(tuesdayAfter)}, 11:00`)
  await expect(confirm).toContainText(otherDoctor.shownAs)
  await expectAccessible(page, 'the move confirmation')
  await confirm.getByRole('button', { name: 'Move booking' }).click()
  const moved = toast(page, `${patient.name} moved to ${mediumDate(tuesdayAfter)}, 11:00`)
  await expect(moved).toBeVisible()
  await expect(slot(page, tuesdayAfter, '11:00', `${patient.name}, booked`)).toBeVisible()
  await expect(inspector(page, 'Appointment').getByRole('region', { name: 'Booking history' })).toContainText(`${personName(desk.name)} moved`)

  await moved.getByRole('button', { name: 'Undo' }).click()
  await expect(toast(page, `${patient.name} moved back`)).toBeVisible()
  await expect(slot(page, tuesdayAfter, '11:00', 'open')).toBeVisible()
  await chooseDoctor(page, doctor)
  await page.getByRole('button', { name: 'Previous week', exact: true }).click()
  await expect(slot(page, monday, '10:00', `${patient.name}, booked`)).toBeVisible()
})

test('drags a booking to an open slot and confirms the move there', async ({ page, seed }) => {
  const { monday, tuesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Petar'))
  await seed.booking(desk, doctor, monday, '10:00', patient)

  await signIn(page, desk)
  await showNextWeek(page, doctor)
  const booked = slot(page, monday, '10:00', `${patient.name}, booked`)
  await booked.dragTo(slot(page, tuesday, '09:30', 'open'))
  const confirm = page.getByRole('dialog', { name: `Move ${patient.name}?` })
  await expect(confirm).toContainText(`${mediumDate(tuesday)}, 09:30`)
  await confirm.getByRole('button', { name: 'Keep time' }).click()
  await expect(confirm).toBeHidden()
  await expect(page.getByRole('status').filter({ hasText: `Moving ${patient.name}` })).toBeHidden()
  await expect(booked).toBeVisible()

  await booked.dragTo(slot(page, tuesday, '11:00', 'open'))
  await expect(confirm).toContainText(`${mediumDate(tuesday)}, 11:00`)
  await confirm.getByRole('button', { name: 'Move booking' }).click()
  await expect(toast(page, `${patient.name} moved to ${mediumDate(tuesday)}, 11:00`)).toBeVisible()
  await expect(slot(page, tuesday, '11:00', `${patient.name}, booked`)).toBeVisible()
  await expect(slot(page, monday, '10:00', 'open')).toBeVisible()
})

test('moves a booking with the keyboard: M, an arrow, Enter, Enter', async ({ page, seed }) => {
  const { monday, tuesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Kalina'))
  await seed.booking(desk, doctor, monday, '10:00', patient)

  await signIn(page, desk)
  await showNextWeek(page, doctor)
  await slot(page, monday, '10:00', `${patient.name}, booked`).focus()
  await page.keyboard.press('m')
  await expect(page.getByRole('status').filter({ hasText: `Moving ${patient.name}` })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(slot(page, tuesday, '10:00', 'open, move here')).toBeFocused()
  await page.keyboard.press('Enter')
  const confirm = page.getByRole('dialog', { name: `Move ${patient.name}?` })
  await expect(confirm.getByRole('button', { name: 'Move booking' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(toast(page, `${patient.name} moved to ${mediumDate(tuesday)}, 10:00`)).toBeVisible()
  await expect(slot(page, tuesday, '10:00', `${patient.name}, booked`)).toBeVisible()
})

test('asks before leaving a half-filled booking', async ({ page, seed }) => {
  const { tuesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  await showNextWeek(page, doctor)

  await slot(page, tuesday, '09:00', 'open').click()
  const booking = inspector(page, 'New booking')
  const patientField = booking.getByRole('combobox', { name: 'Patient' })
  await patientField.fill('Somebody New')
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(patientField).toHaveValue('Somebody New')

  const patientsTab = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Patients' })
  await patientsTab.click()
  const leave = page.getByRole('alertdialog', { name: 'Leave this booking unfinished?' })
  await expect(leave.getByRole('button', { name: 'Keep editing' })).toBeFocused()
  await expectAccessible(page, 'the leave prompt')
  await leave.getByRole('button', { name: 'Keep editing' }).click()
  await expect(leave).toBeHidden()
  await expect(patientField).toHaveValue('Somebody New')

  await page.goBack()
  await expect(leave).toBeVisible()
  await leave.getByRole('button', { name: 'Keep editing' }).click()
  await expect(booking).toBeVisible()

  await slot(page, tuesday, '10:00', 'open').click()
  await expect(leave).toBeHidden()
  await expect(booking.getByRole('list', { name: 'Booking steps' })).toContainText(`${mediumDate(tuesday)}, 10:00`)
  await expect(patientField).toHaveValue('Somebody New')

  await patientsTab.click()
  await leave.getByRole('button', { name: 'Leave without booking' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Patients' })).toBeVisible()
})

test('moves between slots with the keyboard and opens a booking with Enter', async ({ page, seed }) => {
  const { monday, tuesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  await showNextWeek(page, doctor)

  await slot(page, monday, '09:00', 'open').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await expect(slot(page, tuesday, '09:30', 'open')).toBeFocused()
  await page.keyboard.press('End')
  await expect(slot(page, addDays(monday, 6), '09:30', 'open')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(slot(page, monday, '09:30', 'open')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(slot(page, tuesday, '09:30', 'open')).toBeFocused()
  await page.keyboard.press('Enter')
  const booking = inspector(page, 'New booking')
  await expect(booking.getByRole('list', { name: 'Booking steps' })).toContainText(`${mediumDate(tuesday)}, 09:30`)
  await page.keyboard.press('Escape')
  await expect(booking).toBeHidden()
  await expect(slot(page, tuesday, '09:30', 'open')).toBeFocused()

  await page.keyboard.press('PageDown')
  await expect(slot(page, addDays(tuesday, 7), '09:30', 'open')).toBeFocused()
  await page.keyboard.press('t')
  await expect(page.getByRole('button', { name: 'Today', exact: true })).toBeDisabled()
})

test('books from New booking: a new patient, the earliest opening in a department', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Maria'))

  await signIn(page, desk)
  await page.getByRole('toolbar', { name: 'Timetable controls' }).getByRole('button', { name: 'New booking' }).click()
  const booking = inspector(page, 'New booking')
  await choose(booking, 'Department', new RegExp(` · ${doctor.department}$`))
  const openings = booking.getByRole('region', { name: 'Earliest openings' })
  const first = openings.getByRole('button', { name: new RegExp(`with ${doctor.shownAs}$`) }).first()
  await expect(first).toBeVisible()
  await expectAccessible(page, 'the When step')
  const label = (await first.getAttribute('aria-label')) ?? ''
  const [, when = '', time = ''] = /^(.+, (\d{2}:\d{2})) with /.exec(label) ?? []
  await first.click()

  await booking.getByRole('button', { name: 'New patient' }).click()
  await booking.getByRole('button', { name: 'Continue' }).click()
  const fullName = booking.getByRole('textbox', { name: 'Full name' })
  await expect(fullName).toBeFocused()
  await expect(fullName).toHaveAttribute('aria-invalid', 'true')
  await fullName.fill(patient.name)
  await typeDate(booking, 'Date of birth', patient.dateOfBirth)
  await booking.getByRole('textbox', { name: 'Phone' }).fill(patient.phoneNumber)
  await booking.getByRole('button', { name: 'Continue' }).click()
  await booking.getByRole('button', { name: `Book ${time}` }).click()
  await expect(toast(page, `${patient.name} booked for ${when}`)).toBeVisible()
  await expect(inspector(page, 'Appointment').getByRole('heading', { name: patient.name })).toBeVisible()
  await expect(page.getByRole('region', { name: `Week of ${doctor.shownAs}` })).toBeVisible()
})

test('asks whether a new patient is someone already on file', async ({ page, seed }) => {
  const { monday, tuesday } = week()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const onFile = newPatient(uniqueName('Ivan'))
  await seed.booking(desk, doctor, monday, '10:00', onFile)

  await signIn(page, desk)
  await showNextWeek(page, doctor)
  await slot(page, tuesday, '11:00', 'open').click()
  const booking = inspector(page, 'New booking')
  await booking.getByRole('button', { name: 'New patient' }).click()
  await booking.getByRole('textbox', { name: 'Full name' }).fill(uniqueName('Ivan'))
  await typeDate(booking, 'Date of birth', '1980-05-12')
  await booking.getByRole('textbox', { name: 'Phone' }).fill(onFile.phoneNumber)
  await booking.getByRole('button', { name: 'Continue' }).click()
  await booking.getByRole('button', { name: 'Book 11:00' }).click()

  await expect(booking.getByRole('listitem').filter({ hasText: 'Is this the same patient?' })).toBeVisible()
  await expectAccessible(page, 'the same-patient step')
  await expectOnePrimaryPerRegion(page, 'the same-patient step')
  await booking.getByRole('listitem').filter({ hasText: onFile.name }).getByRole('button', { name: 'Use this patient' }).click()
  await expect(toast(page, `${onFile.name} booked for ${mediumDate(tuesday)}, 11:00`)).toBeVisible()
  await expect(slot(page, tuesday, '11:00', `${onFile.name}, booked`)).toBeVisible()
})

test('shows a department’s day with one column per doctor', async ({ page, seed }) => {
  const tomorrow = addDays(clinicToday(), 1)
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Petar'))
  await seed.booking(desk, doctor, tomorrow, '10:00', patient)

  await signIn(page, desk)
  const toolbar = page.getByRole('toolbar', { name: 'Timetable controls' })
  await pickRadio(toolbar, 'View', 'Day')
  await choose(toolbar, 'Department', new RegExp(` · ${doctor.department}$`))
  await toolbar.getByRole('button', { name: 'Next day', exact: true }).click()

  const column = page.getByRole('region', { name: doctor.shownAs, exact: true })
  const visit = column.getByRole('button', { name: `${longDate(tomorrow)}, 10:00: ${patient.name}, booked`, exact: true })
  await expect(visit).toBeVisible()
  await expectAccessible(page, 'the day board')
  await expectTargetSizes(page, 32, 'the day board')
  await visit.click()
  await expect(inspector(page, 'Appointment').getByRole('heading', { name: patient.name })).toBeVisible()
  await column.getByRole('button', { name: `${longDate(tomorrow)}, 11:00: open`, exact: true }).click()
  await expect(inspector(page, 'New booking').getByRole('list', { name: 'Booking steps' })).toContainText(`${mediumDate(tomorrow)}, 11:00`)
})

test('explains a pause after too many requests and carries on by itself', async ({ page, seed }) => {
  const [monday = ''] = nextWeek()
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  await chooseDoctor(page, doctor)
  await expect(page.getByRole('grid')).toBeVisible()
  await page.waitForTimeout(500)

  const origin = new URL(page.url()).origin
  await page.route(
    '**/api/appointments?**',
    (route) =>
      route.fulfill({
        status: 429,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Expose-Headers': 'Retry-After',
          'Retry-After': '3',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' }),
      }),
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Next week', exact: true }).click()
  const notice = toast(page, 'Too many requests from this network. Trying again in 3 s.')
  await expect(notice).toBeVisible()
  await page.getByRole('button', { name: 'Next week', exact: true }).click()
  await expect(slot(page, addDays(monday, 7), '09:00', 'open')).toBeVisible({ timeout: 15_000 })
  await expect(notice).toBeHidden()
})

test('renews the session once its token is ten minutes old', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  const stored = () =>
    page.evaluate(() => ({
      id: sessionStorage.getItem('hospital-frontend-session'),
      token: sessionStorage.getItem('hospital-frontend-token'),
    }))
  const before = await stored()
  await page.waitForTimeout(1_100)

  await page.clock.install()
  const renewal = page.waitForResponse((response) => response.url().endsWith('/api/auth/refresh'))
  await page.clock.fastForward('15:00')
  await page.getByRole('button', { name: 'Next week', exact: true }).click()
  const renewed = await renewal
  expect(renewed.status()).toBe(200)
  const { token } = (await renewed.json()) as { token: string }
  expect(token).not.toBe(before.token)
  await expect.poll(async () => (await stored()).token).toBe(token)
  expect((await stored()).id).toBe(before.id)

  const patients = page.waitForRequest((request) => request.url().includes('/api/patients'))
  await go(page, 'Patients')
  expect((await patients).headers().authorization).toBe(`Bearer ${token}`)
})

test('an idle reception tab polls at most once a minute', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await page.clock.install()
  await signIn(page, desk)
  await chooseDoctor(page, doctor)
  await expect(page.getByRole('grid')).toBeVisible()
  await page.waitForTimeout(1_000)

  const sent: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/')) sent.push(request.url())
  })
  for (let minute = 0; minute < 5; minute++) {
    await page.clock.fastForward('01:00')
    await page.waitForTimeout(500)
  }
  expect(sent.length, sent.join('\n')).toBeGreaterThanOrEqual(1)
  expect(sent.length, sent.join('\n')).toBeLessThanOrEqual(10)
})

test('switches between cached weeks in under 400 ms', async ({ page, seed }) => {
  test.skip(Boolean(process.env.CI), 'timing is checked on a developer machine only')
  const [monday = ''] = nextWeek()
  const later = addDays(monday, 7)
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  await showNextWeek(page, doctor)
  await page.getByRole('button', { name: 'Next week', exact: true }).click()
  await expect(slot(page, later, '09:00', 'open')).toBeVisible()
  await page.getByRole('button', { name: 'Previous week', exact: true }).click()
  await expect(slot(page, monday, '09:00', 'open')).toBeVisible()

  const times: number[] = []
  for (let run = 0; run < 5; run++) {
    times.push(await timeTo(page, 'Next week', `${longDate(later)}, 09:00: open`))
    times.push(await timeTo(page, 'Previous week', `${longDate(monday)}, 09:00: open`))
  }
  const sorted = [...times].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] ?? Infinity
  expect(median, `week switches took ${times.map((time) => Math.round(time)).join(', ')} ms`).toBeLessThan(400)
})
