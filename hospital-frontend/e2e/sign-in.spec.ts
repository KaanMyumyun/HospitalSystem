import { expectAccessible } from './axe.ts'
import { ensureDemoAccounts } from './demo.ts'
import { expect, go, signIn, test, toast } from './fixtures.ts'
import { admin } from './settings.ts'
import { expectNavigationSize, expectOnePrimaryPerRegion, expectTargetSizes } from './ux.ts'

test('says what is missing, refuses a wrong password, then signs in and out', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  await page.goto('/')
  await expect(page.getByRole('status').filter({ hasText: 'Server ready' })).toBeVisible()
  await expectAccessible(page, 'sign-in')
  await expectTargetSizes(page, 32, 'sign-in')
  await expectOnePrimaryPerRegion(page, 'sign-in')

  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Enter your username.')).toBeVisible()
  await expect(page.getByText('Enter your password.')).toBeVisible()

  await page.getByLabel('Username').fill(desk.name)
  await page.getByLabel('Password', { exact: true }).fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Wrong username or password.')

  await page.getByLabel('Password', { exact: true }).fill(desk.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/#\/reception$/)
  const navigation = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(navigation.getByRole('link', { name: 'Reception' })).toHaveAttribute('aria-current', 'page')

  await page.getByRole('button', { name: /, account menu$/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible()
  await expect(page.getByText('You are signed out.')).toBeVisible()
})

test('shows each role its own screens, and only those', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  const doctor = await seed.doctor()
  await signIn(page, desk)
  await expectNavigationSize(page, 2)
  await page.goto('/#/admin/users')
  await expect(page).toHaveURL(/#\/reception$/)
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link')).toHaveText(['Reception', 'Patients'])

  await page.evaluate(() => sessionStorage.clear())
  await signIn(page, doctor)
  await expect(page).toHaveURL(/#\/my-day$/)
  await expectNavigationSize(page, 1)

  await page.evaluate(() => sessionStorage.clear())
  await signIn(page, admin)
  await expect(page).toHaveURL(/#\/admin$/)
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link')).toHaveText([
    'Overview',
    'Departments',
    'Doctors',
    'Staff',
    'Audit log',
  ])
  await page.goto('/#/reception')
  await expect(page).toHaveURL(/#\/admin$/)
  await page.goto('/#/nowhere')
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Go to my home screen' }).click()
  await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible()
})

test('switches to Bulgarian on the sign-in page, keeps it after a reload, and back from the menu', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  await page.goto('/')
  await page.getByRole('radio', { name: 'Български' }).click()
  await expect(page.getByRole('heading', { name: 'Вход', level: 1 })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg')

  await page.getByLabel('Потребителско име').fill(desk.name)
  await page.getByLabel('Парола', { exact: true }).fill(desk.password)
  await page.getByRole('button', { name: 'Влез', exact: true }).click()
  const navigation = page.getByRole('navigation', { name: 'Основна навигация' })
  await expect(navigation.getByRole('link', { name: 'Регистратура' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Регистратура', level: 1 })).toBeVisible()
  await expect(page).toHaveTitle(/Регистратура/)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Регистратура', level: 1 })).toBeVisible()
  await expect(page.getByRole('grid').getByRole('columnheader').nth(1)).toHaveText(/понеделник|вторник|сряда|четвъртък|петък|събота|неделя/)
  await expectAccessible(page, 'reception in Bulgarian')

  await page.getByRole('radiogroup', { name: 'Език' }).getByRole('radio', { name: 'English' }).click()
  await expect(page.getByRole('heading', { name: 'Reception', level: 1 })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('asks to sign in again when the session ends, then returns to the same screen', async ({ page, seed }) => {
  const desk = await seed.frontDesk()
  await signIn(page, desk)
  await go(page, 'Patients')
  await page.evaluate(() => sessionStorage.setItem('hospital-frontend-token', 'no-longer-valid'))
  await page.getByRole('searchbox', { name: 'Find a patient' }).fill('Someone')

  await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible()
  await expect(page.getByText('Your session ended. Sign in again to carry on where you were.')).toBeVisible()
  await page.getByLabel('Username').fill(desk.name)
  await page.getByLabel('Password', { exact: true }).fill(desk.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Patients', level: 1 })).toBeVisible()
})

test('counts the seconds while the server wakes up, and says when it is ready', async ({ page }) => {
  await page.route('**/health/ready', async (route) => {
    await new Promise((done) => setTimeout(done, 4_000))
    await route.continue()
  })
  await page.goto('/')
  const pill = page.getByRole('status').filter({ hasText: /Server/ })
  await expect(pill).toHaveText(/Server waking up… [1-9] s/)
  await expect(pill).toHaveText('Server ready', { timeout: 10_000 })
})

test('lets visitors explore with demo accounts that explain every lock and never hit a refusal', async ({ page, extraHTTPHeaders }) => {
  await ensureDemoAccounts(extraHTTPHeaders ?? {})
  const refused: string[] = []
  page.on('response', (response) => {
    if (response.status() === 403) refused.push(response.url())
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Explore as Reception' }).click()
  await expect(page.getByRole('heading', { name: 'Reception', level: 1 })).toBeVisible()
  await expect(page.getByText(/Demo account: look around freely/)).toBeVisible()
  await page.getByRole('button', { name: 'New booking' }).click()
  await expect(page.getByRole('dialog', { name: 'New booking is locked' })).toContainText('Demo accounts can look around but not change anything.')
  await page.keyboard.press('Escape')
  await go(page, 'Patients')
  await expectAccessible(page, 'patients for a demo account')

  await page.getByRole('button', { name: /, account menu$/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: 'Explore as Administration' }).click()
  await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible()
  await go(page, 'Staff')
  await expect(page.getByText('Accounts are hidden in the demo')).toBeVisible()
  await go(page, 'Audit log')
  await go(page, 'Doctors')
  await page.getByRole('button', { name: 'Add a doctor' }).click()
  await expect(page.getByRole('dialog', { name: 'Add a doctor is locked' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.goto('/#/admin/doctors/new')
  await expect(page.getByText('Demo accounts can see this wizard but not use it.')).toBeVisible()
  await expect(toast(page, /./)).toHaveCount(0)

  expect(refused, 'requests the API refused').toEqual([])
})
