import { appendFileSync, mkdirSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { resolve } from 'node:path'
import type { Page } from '@playwright/test'
import { choose } from './fields.ts'
import { expect, test } from './fixtures.ts'
import type { Account } from './fixtures.ts'
import { seedVisualClinic } from './visualSeed.ts'
import type { VisualClinic } from './visualSeed.ts'

const folder = resolve(import.meta.dirname, '../test-results/visual')
mkdirSync(folder, { recursive: true })

let clinic: VisualClinic

test.describe.configure({ mode: 'parallel' })
test.use({ timezoneId: 'Europe/Sofia' })

test.beforeAll(async () => {
  test.setTimeout(180_000)
  clinic = await seedVisualClinic()
})

const inFlight = new WeakMap<Page, Set<unknown>>()

async function prepare(page: Page) {
  await page.setExtraHTTPHeaders({ 'X-Forwarded-For': `10.${randomInt(160, 250)}.${randomInt(0, 256)}.${randomInt(1, 255)}` })
  await page.clock.install({ time: clinic.now })
  const pending = new Set<unknown>()
  inFlight.set(page, pending)
  page.on('request', (request) => {
    if (!request.url().includes('/health/')) pending.add(request)
  })
  page.on('requestfinished', (request) => pending.delete(request))
  page.on('requestfailed', (request) => pending.delete(request))
}

async function settle(page: Page, busy = false) {
  const pending = inFlight.get(page)
  await expect
    .poll(() => pending?.size ?? 0, {
      timeout: 15_000,
      message: `requests still open: ${[...(pending ?? [])].map((request) => (request as { url: () => string }).url()).join(', ')}`,
    })
    .toBe(0)
  if (!busy) {
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByRole('gridcell', { name: /: loading$/ })).toHaveCount(0, { timeout: 15_000 })
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(350)
}

async function nameMismatches(page: Page) {
  return page.evaluate(() => {
    const plain = (text: string) =>
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    const roles = ['button', 'link', 'menuitem', 'menuitemradio', 'tab', 'radio', 'checkbox', 'option', 'switch', 'combobox']
    const shown = (root: HTMLElement) => {
      const parts: string[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        if (!walker.currentNode.parentElement?.closest('.visually-hidden')) parts.push(walker.currentNode.textContent ?? '')
      }
      return parts.join(' ')
    }
    const found: string[] = []
    for (const element of document.querySelectorAll<HTMLElement>('[aria-label]')) {
      const role = element.getAttribute('role') ?? ({ BUTTON: 'button', A: 'link' } as Record<string, string>)[element.tagName] ?? ''
      if (!roles.includes(role) || element.closest('[aria-hidden="true"], [inert]') || element.checkVisibility?.() === false) continue
      const visible = plain(shown(element))
      const label = plain(element.getAttribute('aria-label') ?? '')
      if (visible && !` ${label} `.includes(` ${visible} `)) found.push(`${role} "${element.getAttribute('aria-label')}" shows "${shown(element).replace(/\s+/g, ' ').trim()}"`)
    }
    return found
  })
}

async function shot(page: Page, name: string, options: { fullPage?: boolean; busy?: boolean } = {}) {
  await settle(page, options.busy)
  const project = test.info().titlePath.length > 2 ? `${test.info().titlePath[1]}-` : 'a-'
  const mismatches = await nameMismatches(page)
  if (mismatches.length > 0) appendFileSync(`${folder}/name-mismatches.txt`, `## ${project}${name}\n${[...new Set(mismatches)].join('\n')}\n`)
  await page.screenshot({ path: `${folder}/${project}${name}.png`, fullPage: options.fullPage, animations: 'disabled', caret: 'hide' })
}

async function signIn(page: Page, account: Account) {
  await page.goto('/')
  await page.locator('input[autocomplete="username"]').fill(account.name)
  await page.locator('input[autocomplete="current-password"]').fill(account.password)
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('main h1')).toBeVisible()
}

async function enter(page: Page, account: Account, path?: string) {
  await prepare(page)
  await signIn(page, account)
  if (path) await page.goto(`/#${path}`)
}

function reception(query: Record<string, string | number>) {
  return `/reception?${new URLSearchParams(Object.entries(query).map(([key, value]) => [key, String(value)]))}`
}

async function weekOf(page: Page, doctor: { shownAs: string }) {
  await expect(page.getByRole('region', { name: `Week of ${doctor.shownAs}` })).toBeVisible()
}

const core = {
  async signIn(page: Page, name: string) {
    await prepare(page)
    await page.goto('/')
    await expect(page.locator('button[type="submit"]')).toBeVisible()
    await shot(page, name)
  },
  async week(page: Page, name: string) {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId }))
    await expect(page.getByRole('grid')).toBeVisible()
    await shot(page, name)
  },
  async unmarked(page: Page, name: string) {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId, appt: clinic.appointments.unmarked }))
    await expect(page.getByRole('complementary').getByRole('heading', { level: 2 }).first()).toBeVisible()
    await shot(page, name)
  },
  async when(page: Page, name: string) {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId, book: 'new', patient: clinic.patients.cyrillic }))
    await expect(page.getByRole('region', { name: /^(Earliest openings|Най-ранни свободни часове)$/ })).toBeVisible()
    await shot(page, name)
  },
  async dayBoard(page: Page, name: string) {
    await enter(page, clinic.desk, reception({ view: 'day', dept: clinic.departments.Cardiology ?? 1, date: clinic.anchor }))
    await shot(page, name)
  },
  async patients(page: Page, name: string) {
    await enter(page, clinic.desk, '/patients')
    await expect(page.getByRole('table')).toBeVisible()
    await shot(page, name)
  },
  async record(page: Page, name: string) {
    await enter(page, clinic.desk, `/patients/${clinic.patients.cyrillic}`)
    await expect(page.getByRole('heading', { name: 'Йордан Кирилов', level: 1 })).toBeVisible()
    await shot(page, name, { fullPage: true })
  },
  async myDay(page: Page, name: string) {
    await enter(page, clinic.doctors.busy)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, name)
  },
  async overview(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, '/admin')
    await shot(page, name)
  },
  async departments(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, '/admin/departments')
    await shot(page, name, { fullPage: true })
  },
  async doctors(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, '/admin/doctors')
    await shot(page, name)
  },
  async doctorHours(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, `/admin/doctors?doctor=${clinic.doctors.busy.doctorId}&tab=hours`)
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot(page, name)
  },
  async staff(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, '/admin/users')
    await shot(page, name)
  },
  async audit(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, '/admin/audit-log')
    await shot(page, name)
  },
  async wizard(page: Page, name: string) {
    await enter(page, { name: 'admin', password: 'e2e-admin-password' }, '/admin/doctors/new')
    await shot(page, name)
  },
}

const admin = { name: 'admin', password: 'e2e-admin-password' }

test.describe('a', () => {
  for (const [key, run] of Object.entries(core)) {
    test(`core ${key} @visual`, async ({ page }) => run(page, key))
  }

  test('sign-in states @visual', async ({ page }) => {
    await prepare(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await shot(page, 'signin-empty')
    await page.getByLabel('Username').fill('nobody.here')
    await page.getByLabel('Password', { exact: true }).fill('wrong-password')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await shot(page, 'signin-wrong')
  })

  test('server waking @visual', async ({ page }) => {
    await prepare(page)
    await page.route('**/health/ready', async (route) => {
      await new Promise((done) => setTimeout(done, 8_000))
      await route.continue().catch(() => undefined)
    })
    await page.goto('/')
    await page.waitForTimeout(3_000)
    await shot(page, 'signin-waking', { busy: true })
  })

  test('reception week states @visual', async ({ page }) => {
    const busy = clinic.doctors.busy
    await enter(page, clinic.desk, reception({ doctor: busy.doctorId, week: clinic.bookingDay, appt: clinic.appointments.moved }))
    await weekOf(page, busy)
    await expect(page.getByRole('complementary', { name: 'Appointment', exact: true })).toBeVisible()
    await shot(page, 'reception-appointment')

    const pane = page.getByRole('complementary', { name: 'Appointment', exact: true })
    await pane.getByRole('button', { name: 'Cancel booking' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await shot(page, 'reception-cancel')
    await dialog.getByRole('button', { name: 'Cancel booking' }).click()
    await shot(page, 'reception-cancel-error')
    await dialog.getByRole('button', { name: 'Keep booking' }).click()

    await pane.getByRole('button', { name: 'Move' }).click()
    await shot(page, 'reception-move')
    await page.getByRole('gridcell', { name: /: open, move here$/ }).first().click()
    await expect(page.getByRole('dialog', { name: /^Move / })).toBeVisible()
    await shot(page, 'reception-move-confirm')
  })

  test('reception keyboard focus @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId }))
    await page.getByRole('gridcell', { name: /: open$/ }).first().focus()
    await page.keyboard.press('ArrowDown')
    await shot(page, 'reception-focus')
  })

  test('booking from a slot @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId, week: clinic.bookingDay }))
    await page.getByRole('gridcell', { name: /: open$/ }).last().click()
    const booking = page.getByRole('complementary', { name: 'New booking', exact: true })
    await booking.getByRole('combobox', { name: 'Patient' }).fill('Petrov')
    await expect(page.getByRole('listbox')).toBeVisible()
    await shot(page, 'booking-patient-search')
    await page.getByRole('option', { name: /^Ivan Petrov/ }).click()
    await expect(booking.getByRole('button', { name: /^Book \d\d:\d\d$/ })).toBeVisible()
    await shot(page, 'booking-confirm')
  })

  test('booking a new patient @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId, week: clinic.bookingDay }))
    await page.getByRole('gridcell', { name: /: open$/ }).last().click()
    const booking = page.getByRole('complementary', { name: 'New booking', exact: true })
    await booking.getByRole('button', { name: 'New patient' }).click()
    await booking.getByRole('button', { name: 'Continue' }).click()
    await shot(page, 'booking-new-patient-errors')
  })

  test('leaving a half-filled booking @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId, week: clinic.bookingDay }))
    await page.getByRole('gridcell', { name: /: open$/ }).last().click()
    const booking = page.getByRole('complementary', { name: 'New booking', exact: true })
    await booking.getByRole('combobox', { name: 'Patient' }).fill('Petrova')
    await page.keyboard.press('Escape')
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Patients' }).click()
    await expect(page.getByRole('alertdialog', { name: 'Leave this booking unfinished?' })).toBeVisible()
    await shot(page, 'booking-leave')
  })

  test('booking openings in another department @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId, book: 'new', patient: clinic.patients.child }))
    const booking = page.getByRole('complementary', { name: 'New booking', exact: true })
    await choose(booking, 'Department', / · Paediatrics$/)
    await expect(booking.getByRole('region', { name: 'Earliest openings' })).toBeVisible()
    await shot(page, 'booking-when-paediatrics')
  })

  test('reception other doctors @visual', async ({ page }) => {
    const { away, unscheduled, paused, internal } = clinic.doctors
    await enter(page, clinic.desk, reception({ doctor: away.doctorId, week: clinic.bookingDay }))
    await weekOf(page, away)
    await shot(page, 'reception-away')
    await page.goto(`/#${reception({ doctor: unscheduled.doctorId })}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, 'reception-no-hours')
    await page.goto(`/#${reception({ doctor: paused.doctorId })}`)
    await shot(page, 'reception-paused')
    await page.goto(`/#${reception({ view: 'day', dept: internal.departmentId, date: clinic.anchor })}`)
    await shot(page, 'dayboard-cyrillic')
  })

  test('reception loading and errors @visual', async ({ page }) => {
    await prepare(page)
    await signIn(page, clinic.desk)
    await page.route(/\/api\/appointments\?/, async (route) => {
      await new Promise((done) => setTimeout(done, 5_000))
      await route.continue().catch(() => undefined)
    })
    await page.goto(`/#${reception({ doctor: clinic.doctors.away.doctorId })}`)
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${folder}/a-reception-loading.png`, animations: 'disabled' })
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await page.route(/\/api\/appointments\?/, (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
    await page.goto(`/#${reception({ doctor: clinic.doctors.children.doctorId })}`)
    await page.reload()
    await expect(page.getByRole('button', { name: /Try again/ }).first()).toBeVisible({ timeout: 15_000 })
    await shot(page, 'reception-error')
  })

  test('reception stale data @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId }))
    await expect(page.getByRole('grid')).toBeVisible()
    await settle(page)
    await page.route(/\/api\/appointments\?/, (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
    await page.clock.fastForward(61_000)
    await expect(page.getByRole('status').filter({ hasText: "Couldn't refresh" })).toBeVisible({ timeout: 15_000 })
    await shot(page, 'reception-stale')
  })

  test('too many requests @visual', async ({ page }) => {
    await enter(page, clinic.desk)
    await page.route(/\/api\/appointments\?/, (route) => route.fulfill({ status: 429, headers: { 'Retry-After': '30' }, body: '' }), { times: 1 })
    await page.goto(`/#${reception({ doctor: clinic.doctors.internal.doctorId })}`)
    await expect(page.locator('.toast').first()).toBeVisible()
    await page.screenshot({ path: `${folder}/a-toast-429.png`, animations: 'disabled' })
  })

  test('shell overlays @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId }))
    await page.keyboard.press('/')
    await page.keyboard.type('Iv')
    await expect(page.getByRole('listbox')).toBeVisible()
    await shot(page, 'search-results')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    const menu = page.getByRole('button', { name: `${clinic.desk.shownAs}, account menu` })
    await menu.click()
    await expect(page.getByRole('menu')).toBeVisible()
    await shot(page, 'user-menu')
    await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click()
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
    await shot(page, 'shortcuts')
    await page.keyboard.press('Escape')

    await menu.click()
    await page.getByRole('menuitem', { name: 'Change password' }).click()
    const dialog = page.getByRole('dialog', { name: 'Change password' })
    await dialog.getByRole('button', { name: 'Change password' }).click()
    await shot(page, 'change-password-errors')
  })

  test('patients states @visual', async ({ page }) => {
    await enter(page, clinic.desk, '/patients?q=%D0%BE%D0%B2%D0%B0')
    await expect(page.getByRole('table')).toBeVisible()
    await shot(page, 'patients-search')
    await page.goto('/#/patients?q=zzzz')
    await expect(page.getByRole('table')).toHaveCount(0)
    await shot(page, 'patients-empty')
    await page.goto(`/#/patients/${clinic.patients.long}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, 'patient-long', { fullPage: true })
    await page.goto(`/#/patients/${clinic.patients.child}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, 'patient-child', { fullPage: true })
    await page.getByRole('button', { name: 'Edit details' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('textbox', { name: 'Phone' }).fill('12')
    await sheet.getByRole('button', { name: /^Save/ }).click()
    await shot(page, 'patient-edit-error')
  })

  test('my day states @visual', async ({ page }) => {
    const busy = clinic.doctors.busy
    await enter(page, busy)
    await page.getByRole('button', { name: /^Change mark for / }).first().click()
    await expect(page.getByRole('menu')).toBeVisible()
    await shot(page, 'myday-mark-menu')
    await page.keyboard.press('Escape')
    let saturday = clinic.anchor
    while (new Date(`${saturday}T12:00:00Z`).getUTCDay() !== 6) saturday = new Date(Date.parse(`${saturday}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
    await page.goto(`/#/my-day?date=${saturday}`)
    await shot(page, 'myday-empty')
  })

  test('admin overlays @visual', async ({ page }) => {
    await enter(page, admin, '/admin/departments')
    await page.getByRole('button', { name: 'New department' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('button', { name: /^Create/ }).click()
    await shot(page, 'department-new-error')
    await page.keyboard.press('Escape')
    await page.getByRole('listitem', { name: 'Cardiology', exact: true }).getByRole('button', { name: 'Close department' }).click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await shot(page, 'department-close-affected')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Keep it open' }).click()

    await page.goto('/#/admin/doctors?view=hours')
    await shot(page, 'doctors-hours', { fullPage: true })
    await page.goto(`/#/admin/doctors?doctor=${clinic.doctors.busy.doctorId}&tab=details`)
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot(page, 'doctor-details')
    await page.goto(`/#/admin/doctors?doctor=${clinic.doctors.away.doctorId}&tab=time-off`)
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot(page, 'doctor-time-off')
    await page.goto(`/#/admin/doctors?doctor=${clinic.doctors.unscheduled.doctorId}&tab=hours`)
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot(page, 'doctor-no-hours')
  })

  test('staff overlays @visual', async ({ page }) => {
    await enter(page, admin, '/admin/users')
    await page.getByRole('button', { name: `Change role for ${clinic.pending.shownAs}` }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot(page, 'staff-role')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /Reset and unlock/ }).first().click()
    await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toBeVisible()
    await shot(page, 'staff-reset')
    await page.keyboard.press('Escape')
    await page.goto('/#/admin/audit-log?q=Cancel')
    await shot(page, 'audit-search')
  })

  test('wizard empty step @visual', async ({ page }) => {
    await enter(page, admin, '/admin/doctors/new')
    const steps = page.getByRole('list', { name: 'Steps to add a doctor' })
    await steps.getByRole('button', { name: 'Create account' }).click()
    await shot(page, 'wizard-account-error')
  })

  test('system screens @visual', async ({ page }) => {
    await enter(page, clinic.desk, '/nowhere')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, 'not-found')
  })

  test('no access @visual', async ({ page }) => {
    await prepare(page)
    await page.goto('/')
    await page.getByLabel('Username').fill(clinic.pending.name)
    await page.getByLabel('Password', { exact: true }).fill(clinic.pending.password)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, 'no-access')
  })

  test('demo accounts @visual', async ({ page }) => {
    await prepare(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Explore as Reception' }).click()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    await shot(page, 'demo-reception')
    await page.getByRole('toolbar', { name: 'Timetable controls' }).getByRole('button', { name: /New booking/ }).click()
    await shot(page, 'demo-locked')
  })

  test('demo admin @visual', async ({ page }) => {
    await prepare(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Explore as Administration' }).click()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    await shot(page, 'demo-admin')
    await page.goto('/#/admin/users')
    await shot(page, 'demo-staff')
  })
})

test.describe('tokyo', () => {
  test.use({ timezoneId: 'Asia/Tokyo' })
  test('clinic time warning @visual', async ({ page }) => {
    await enter(page, clinic.desk, reception({ doctor: clinic.doctors.busy.doctorId }))
    await expect(page.getByRole('grid')).toBeVisible()
    await shot(page, 'clock-warning')
  })
})

const variants = [
  { name: 'dark', use: { colorScheme: 'dark' as const } },
  { name: 'bg', use: { locale: 'bg-BG' } },
  { name: 'tablet', use: { viewport: { width: 1024, height: 768 } } },
  { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
]

for (const variant of variants) {
  test.describe(variant.name, () => {
    test.use(variant.use)
    for (const [key, run] of Object.entries(core)) {
      test(`${key} @visual`, async ({ page }) => run(page, key))
    }
  })
}
