import { expectAccessible } from './axe.ts'
import { addDays, clinicToday } from './clinic.ts'
import { expect, newPatient, signIn, test, toast, uniqueName } from './fixtures.ts'
import { clinicTimeZone } from './settings.ts'
import { withDatabase } from './sql.ts'
import { expectOnePrimaryPerRegion, expectTargetSizes } from './ux.ts'

function clinicDateOf(instant: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: clinicTimeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant)
}

test('marks a visit that has started with one press, and corrects it', async ({ page, seed }) => {
  const doctor = await seed.doctor()
  const desk = await seed.frontDesk()
  const patient = newPatient(uniqueName('Stoyan'))
  await seed.booking(desk, doctor, addDays(clinicToday(), 1), '10:00', patient)
  const started = new Date(Date.now() - 40 * 60_000)
  started.setUTCSeconds(0, 0)
  await withDatabase((client) =>
    client.query(
      `UPDATE "Appointments" SET "TimeOfAppointment" = $1
       WHERE "DoctorId" = $2 AND "PatientId" = (SELECT "Id" FROM "Patients" WHERE "Name" = $3)`,
      [started.toISOString(), doctor.doctorId, patient.name],
    ),
  )

  await signIn(page, doctor)
  await page.goto(`/#/my-day?date=${clinicDateOf(started)}`)
  const seen = page.getByRole('button', { name: `Mark ${patient.name} as seen` })
  await expect(seen).toBeVisible()
  await expectAccessible(page, 'my day with a visit to mark')
  await expectTargetSizes(page, 32, 'my day')
  await expectOnePrimaryPerRegion(page, 'my day')

  await seen.click()
  await expect(toast(page, `${patient.name} marked as seen`)).toBeVisible()
  await expect(seen).toBeHidden()
  await page.getByRole('button', { name: `Change mark for ${patient.name}` }).click()
  await page.getByRole('menuitem', { name: 'Mark as no-show' }).click()
  await expect(toast(page, `${patient.name} marked as no-show`)).toBeVisible()
  await expect(page.getByRole('main')).toContainText('No-show')
})
