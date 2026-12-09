import { randomInt } from 'node:crypto'
import type pg from 'pg'
import type * as Api from '../src/api-schema.ts'
import { personName } from '../src/lib/names.ts'
import { addDays, clinicInstant, clinicToday } from './clinic.ts'
import { ensureDemoAccounts } from './demo.ts'
import { admin, apiOrigin } from './settings.ts'
import { withDatabase } from './sql.ts'

type Weekday = Api.DayOfWeek
type Hours = { start: number; end: number; slot: number; days: Weekday[]; breakFrom?: number; breakTo?: number }
type DoctorPlan = { name: string; department: string; hours?: Hours; bookable?: boolean }
type PatientPlan = { name: string; phone: string; born: string }

export type VisualAccount = { name: string; password: string; shownAs: string }
export type VisualDoctor = VisualAccount & { doctorId: number; userId: number; department: string; departmentId: number }
export type VisualClinic = {
  anchor: string
  now: Date
  bookingDay: string
  desk: VisualAccount
  pending: VisualAccount
  doctors: Record<'busy' | 'away' | 'unscheduled' | 'paused' | 'children' | 'internal', VisualDoctor>
  departments: Record<string, number>
  patients: { latin: number; cyrillic: number; long: number; child: number }
  appointments: { upcoming: number; unmarked: number; ghost: number; moved: number; seen: number }
}

const password = 'visual-password'
const weekdays: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const dayNames: Weekday[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const departmentNames = [
  'Cardiology',
  'Dermatology',
  'Orthopaedics and Trauma Surgery',
  'Paediatrics',
  'Вътрешни болести',
  'Neurology',
  'Ear, Nose and Throat',
  'Ophthalmology',
]
const closedDepartment = 'Ophthalmology'

const doctorPlans: Record<keyof VisualClinic['doctors'] | 'second' | 'skin' | 'evening', DoctorPlan> = {
  busy: { name: 'maria.ivanova', department: 'Cardiology', hours: { start: 8, end: 16, slot: 30, days: weekdays, breakFrom: 720, breakTo: 780 } },
  second: {
    name: 'georgi.petrov',
    department: 'Cardiology',
    hours: { start: 9, end: 17, slot: 20, days: ['Monday', 'Wednesday', 'Friday'], breakFrom: 780, breakTo: 840 },
  },
  skin: { name: 'elena.dimitrova', department: 'Dermatology', hours: { start: 10, end: 18, slot: 30, days: weekdays } },
  paused: { name: 'stefan.nikolov', department: 'Dermatology', hours: { start: 9, end: 13, slot: 30, days: weekdays }, bookable: false },
  away: {
    name: 'nikolay.georgiev',
    department: 'Orthopaedics and Trauma Surgery',
    hours: { start: 8, end: 14, slot: 15, days: weekdays, breakFrom: 660, breakTo: 690 },
  },
  children: {
    name: 'ana.stoyanova',
    department: 'Paediatrics',
    hours: { start: 9, end: 15, slot: 30, days: ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], breakFrom: 720, breakTo: 750 },
  },
  internal: { name: 'petar.kolev', department: 'Вътрешни болести', hours: { start: 7, end: 15, slot: 30, days: weekdays, breakFrom: 660, breakTo: 690 } },
  evening: {
    name: 'desislava.todorova',
    department: 'Вътрешни болести',
    hours: { start: 12, end: 20, slot: 30, days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], breakFrom: 960, breakTo: 990 },
  },
  unscheduled: { name: 'ivan.marinov', department: 'Neurology' },
}

const deskNames = ['ralitsa.hristova', 'daniela.angelova']
const pendingNames = ['viktor.penev', 'simona.ilieva']

const adults = [
  'Ivan Petrov', 'Elena Georgieva', 'Dimitar Nikolov', 'Gergana Stoyanova', 'Hristo Vasilev', 'Mila Todorova',
  'Kaloyan Dimitrov', 'Radostina Ilieva', 'Plamen Angelov', 'Teodora Marinova', 'Borislav Kostov', 'Yana Hristova',
  'Martin Popov', 'Silvia Koleva', 'Todor Atanasov', 'Vesela Petkova', 'Aleksandar Yordanov', 'Nadezhda Pavlova',
  'Stoyan Mihaylov', 'Rumyana Kirilova', 'Emil Stefanov', 'Kristina Ivanova', 'Lyubomir Zhelev', 'Boryana Nikolova',
  'Nikola Iliev', 'Petya Dimova', 'Asen Raykov', 'Desislava Mitova', 'Valentin Tsvetkov', 'Zornitsa Bozhilova',
  'Йордан Кирилов', 'Мария Петрова', 'Георги Стоянов', 'Цветелина Ангелова', 'Васил Димитров', 'Анелия Христова',
  'Красимир Тодоров', 'Снежана Илиева', 'Любомир Колев', 'Радка Маринова', 'Светослав Попов', 'Даниела Николова',
  'Огнян Василев', 'Ралица Георгиева', 'Венцислав Атанасов', 'Галина Йорданова', 'Божидар Михайлов', 'Таня Стефанова',
  'Росен Павлов', 'Ирина Костова', 'Анна-Мария Константинова-Христофорова',
]
const children = ['Viktoria Ilieva', 'Adam Kolev', 'Sofia Dimitrova', 'Борис Ангелов', 'Калина Петкова', 'Николай Тодоров']
const apiPatients = {
  moved: { name: 'Stefka Borisova', phone: '+359 88 412 7730', born: '1971-04-02' },
  cancelled: { name: 'Ognyan Marinov', phone: '+359 87 650 1184', born: '1958-11-23' },
  long: { name: 'Konstantina Aleksandrova-Hristoforova Velichkova', phone: '+359 89 903 2217', born: '1990-07-15' },
}

const reasons = ['Patient asked to reschedule', 'Patient is unwell', 'Booked by mistake', 'Пациентът се обади да откаже', 'Doctor unavailable']

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function weekdayOf(date: string) {
  return dayNames[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? 'Sunday'
}

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function slotsOf(hours: Hours) {
  const times: string[] = []
  for (let minutes = hours.start * 60; minutes + hours.slot <= hours.end * 60; minutes += hours.slot) {
    const inBreak = hours.breakFrom !== undefined && hours.breakTo !== undefined && minutes < hours.breakTo && minutes + hours.slot > hours.breakFrom
    if (!inBreak) times.push(clock(minutes))
  }
  return times
}

export function visualAnchor(now = Date.now()) {
  let date = clinicToday()
  for (;;) {
    if (weekdays.includes(weekdayOf(date)) && Date.parse(clinicInstant(date, '10:40')) <= now) return date
    date = addDays(date, -1)
  }
}

function nextWorkingDay(after: string, days: Weekday[]) {
  let date = addDays(after, 1)
  while (!days.includes(weekdayOf(date))) date = addDays(date, 1)
  return date
}

function freshAddress() {
  return `10.${randomInt(160, 250)}.${randomInt(0, 256)}.${randomInt(1, 255)}`
}

async function call<T = unknown>(method: string, path: string, token: string | null, body?: unknown, allowFailure = false): Promise<T> {
  const response = await fetch(`${apiOrigin}/api${path}`, {
    method,
    headers: {
      'X-Forwarded-For': freshAddress(),
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  if (!response.ok && !allowFailure) throw new Error(`${method} ${path} answered ${response.status}: ${text}`)
  return (text ? JSON.parse(text) : null) as T
}

async function signIn(name: string, secret: string) {
  const result = await call<Api.LoginResultDto>('POST', '/auth/login', null, { name, password: secret } satisfies Api.LoginDto)
  if (!result.token) throw new Error(`${name} could not sign in: ${result.error}`)
  return result.token
}

function phoneFor(index: number) {
  const digits = String(1_000_000 + ((index * 7_919_411) % 9_000_000))
  if (index % 11 === 3) return `+3592${digits}`
  if (index % 9 === 4) return `0888${digits.slice(1)}`
  return `+3598${['8', '7', '9'][index % 3]}${digits}`
}

function patientsToInsert() {
  const plans: PatientPlan[] = []
  adults.forEach((name, index) => {
    const year = 1942 + ((index * 37) % 62)
    plans.push({ name, phone: phoneFor(index), born: `${year}-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}` })
  })
  children.forEach((name, index) => {
    plans.push({ name, phone: phoneFor(100 + index), born: `${2012 + index * 2}-0${(index % 9) + 1}-1${index}` })
  })
  return plans
}

async function seeded(client: pg.Client) {
  const result = await client.query(`SELECT 1 FROM "Departments" WHERE "Department" = $1`, [departmentNames[0]])
  return result.rowCount === 1
}

async function buildStructure(anchor: string, anchorNow: Date) {
  const token = await signIn(admin.name, admin.password)
  for (const name of departmentNames) await call('POST', '/departments', token, { name } satisfies Api.CreateDepartmentDto)
  const departments = await call<Api.ViewDepartmentDtoListServiceResult>('GET', '/departments', token)
  const departmentId = (name: string) => {
    const id = departments.data?.find((item) => item.name === name)?.id
    if (id === undefined) throw new Error(`No department named ${name}`)
    return id
  }

  const everyone = [...Object.values(doctorPlans).map((plan) => plan.name), ...deskNames, ...pendingNames]
  for (const name of everyone) await call('POST', '/users', token, { name, password } satisfies Api.CreateUserDto)
  const users = await call<Api.UserDisplayDtoPagedResultServiceResult>('GET', `/users?${new URLSearchParams({ page: '1', pageSize: '100' })}`, token)
  const userId = (name: string) => {
    const id = users.data?.items.find((user) => user.userName === name)?.userId
    if (id === undefined) throw new Error(`No user named ${name}`)
    return id
  }

  for (const name of deskNames) await call('PATCH', `/users/${userId(name)}/role`, token, { newRole: 'FrontDesk' } satisfies Api.ChangeRoleDto)
  for (const plan of Object.values(doctorPlans)) {
    await call('PATCH', `/users/${userId(plan.name)}/role`, token, {
      newRole: 'Doctor',
      departmentId: departmentId(plan.department),
    } satisfies Api.ChangeRoleDto)
  }
  const doctors = await call<Api.DoctorDisplayDtoListServiceResult>('GET', '/doctors', token)
  const doctorId = (name: string) => {
    const id = doctors.data?.find((item) => item.userId === userId(name))?.doctorId
    if (id === undefined) throw new Error(`${name} is not a doctor`)
    return id
  }

  for (const plan of Object.values(doctorPlans)) {
    if (!plan.hours) continue
    await call('POST', '/schedules', token, {
      doctorId: doctorId(plan.name),
      startHour: plan.hours.start,
      endHour: plan.hours.end,
      slotDurationMin: plan.hours.slot,
      workingDays: plan.hours.days,
      breakStartMinute: plan.hours.breakFrom ?? null,
      breakEndMinute: plan.hours.breakTo ?? null,
    } satisfies Api.CreateSchedule)
  }
  const schedules = await call<Api.ViewScheduleListServiceResult>('GET', '/schedules', token)
  const scheduleId = (name: string) => {
    const id = schedules.data?.find((item) => item.doctorId === doctorId(name))?.scheduleId
    if (id === undefined) throw new Error(`${name} has no schedule`)
    return id
  }

  const later = [anchor, clinicToday()].sort().at(-1) ?? anchor
  const awayFrom = nextWorkingDay(later, weekdays)
  const awayTo = nextWorkingDay(awayFrom, weekdays)
  await call('POST', `/schedules/${scheduleId(doctorPlans.away.name)}/time-off`, token, {
    firstDay: awayFrom,
    lastDay: awayTo,
    reason: 'Conference in Plovdiv',
  } satisfies Api.AddTimeOffDto)
  const leaveFrom = addDays(awayTo, 7)
  await call('POST', `/schedules/${scheduleId(doctorPlans.internal.name)}/time-off`, token, {
    firstDay: leaveFrom,
    lastDay: addDays(leaveFrom, 4),
    reason: 'Annual leave',
  } satisfies Api.AddTimeOffDto)

  await call('PATCH', `/doctors/${doctorId(doctorPlans.paused.name)}/status`, token, { isActive: false } satisfies Api.ChangeDoctorStatusDto)
  await call('PATCH', `/departments/${departmentId(closedDepartment)}/status`, token, { isActive: false } satisfies Api.ChangeDepartmentStatusDto)

  const deskToken = await signIn(deskNames[0] ?? '', password)
  const busy = doctorPlans.busy
  const bookingDay = nextWorkingDay(later, busy.hours?.days ?? weekdays)
  const book = (patient: PatientPlan, time: string) =>
    call('POST', '/appointments', deskToken, {
      doctorId: doctorId(busy.name),
      patientName: patient.name,
      phoneNumber: patient.phone,
      dateOfBirth: patient.born,
      appointmentTime: clinicInstant(bookingDay, time),
      createNewPatient: true,
    } satisfies Api.CreateAppointmentDto)
  await book(apiPatients.moved, '09:00')
  await book(apiPatients.cancelled, '11:00')
  await book(apiPatients.long, '09:30')

  await withDatabase(async (client) => {
    const idOf = async (name: string) => {
      const result = await client.query<{ Id: number }>(
        `SELECT a."Id" FROM "Appointments" a JOIN "Patients" p ON p."Id" = a."PatientId" WHERE p."Name" = $1`,
        [name],
      )
      return result.rows[0]?.Id ?? 0
    }
    await call('POST', `/appointments/${await idOf(apiPatients.moved.name)}/move`, deskToken, {
      appointmentTime: clinicInstant(bookingDay, '14:00'),
    } satisfies Api.MoveAppointmentDto)
    await call('POST', `/appointments/${await idOf(apiPatients.cancelled.name)}/cancel`, deskToken, {
      reason: 'Patient asked to reschedule',
    } satisfies Api.CancelAppointmentDto)
  })

  for (let attempt = 0; attempt < 3; attempt++) await call('POST', '/auth/login', null, { name: deskNames[1], password: 'not-the-password' }, true)
  for (let attempt = 0; attempt < 10; attempt++) await call('POST', '/auth/login', null, { name: pendingNames[1], password: 'not-the-password' }, true)

  await withDatabase(async (client) => {
    const moments = anchorNow.toISOString()
    await client.query(
      `UPDATE "AuditLogs" SET "CreatedAt" = $1::timestamptz - interval '40 days' + "Id" * interval '7 minutes'
       WHERE "CreatedAt" > $1::timestamptz AND "EntityType" <> 'Appointment' AND "Action" <> 'SignInFailed'`,
      [moments],
    )
    await client.query(
      `UPDATE "AuditLogs" SET "CreatedAt" = $1::timestamptz - interval '95 minutes' + "Id" % 50 * interval '1 minute'
       WHERE "CreatedAt" > $1::timestamptz AND "EntityType" = 'Appointment'`,
      [moments],
    )
    await client.query(
      `UPDATE "AuditLogs" SET "CreatedAt" = $1::timestamptz - interval '25 minutes' + "Id" % 50 * interval '20 seconds'
       WHERE "CreatedAt" > $1::timestamptz AND "Action" = 'SignInFailed'`,
      [moments],
    )
    await client.query(
      `UPDATE "Appointments" SET "CreatedAt" = $1::timestamptz - interval '95 minutes',
         "CancelledAt" = CASE WHEN "CancelledAt" IS NULL THEN NULL ELSE $1::timestamptz - interval '60 minutes' END
       WHERE "CreatedAt" > $1::timestamptz`,
      [moments],
    )
    await client.query(`UPDATE "Users" SET "LockedUntil" = now() + interval '6 hours', "FailedSignInCount" = 0 WHERE "Name" = $1`, [pendingNames[1]])
  })
}

type Visit = { doctorId: number; patientId: number; at: string; status: string; reason: string | null; created: string; cancelled: string | null; deskId: number }

async function addVisits(client: pg.Client, anchor: string, anchorNow: Date) {
  await client.query(
    `INSERT INTO "Patients" ("Name", "PhoneNumber", "DateOfBirth")
     SELECT * FROM unnest($1::text[], $2::text[], $3::date[])`,
    [patientsToInsert().map((plan) => plan.name), patientsToInsert().map((plan) => plan.phone), patientsToInsert().map((plan) => plan.born)],
  )
  const patients = await client.query<{ Id: number; Name: string; DateOfBirth: Date }>(`SELECT "Id", "Name", "DateOfBirth" FROM "Patients" ORDER BY "Id"`)
  const childIds = patients.rows.filter((row) => row.DateOfBirth.getFullYear() >= 2010).map((row) => row.Id)
  const adultIds = patients.rows.filter((row) => row.DateOfBirth.getFullYear() < 2010).map((row) => row.Id)
  const desks = await client.query<{ Id: number }>(`SELECT "Id" FROM "Users" WHERE "Name" = ANY($1) ORDER BY "Name" DESC`, [deskNames])
  const deskIds = desks.rows.map((row) => row.Id)
  const taken = await client.query<{ DoctorId: number; TimeOfAppointment: Date }>(`SELECT "DoctorId", "TimeOfAppointment" FROM "Appointments"`)
  const busySlots = new Set(taken.rows.map((row) => `${row.DoctorId}@${row.TimeOfAppointment.toISOString()}`))
  const away = await client.query<{ DoctorId: number; FirstDay: string; LastDay: string }>(
    `SELECT c."DoctorId", to_char(t."FirstDay", 'YYYY-MM-DD') AS "FirstDay", to_char(t."LastDay", 'YYYY-MM-DD') AS "LastDay"
     FROM "TimeOff" t JOIN "Calendars" c ON c."Id" = t."CalendarId"`,
  )
  const doctorRows = await client.query<{ Id: number; Name: string }>(
    `SELECT d."Id", u."Name" FROM "Doctors" d JOIN "Users" u ON u."Id" = d."UserId"`,
  )
  const doctorIdOf = (name: string) => doctorRows.rows.find((row) => row.Name === name)?.Id ?? 0

  const draw = random(20261208)
  const pick = <T,>(items: T[]) => items[Math.floor(draw() * items.length)] as T
  const visits: Visit[] = []
  const now = anchorNow.getTime()
  const fixedToday: Record<string, [string, string] | undefined> = {
    '08:00': ['Completed', ''],
    '08:30': ['Completed', ''],
    '09:00': ['NoShow', ''],
    '09:30': ['Completed', ''],
    '10:00': ['Scheduled', ''],
    '10:30': ['Scheduled', ''],
    '11:00': ['Scheduled', ''],
    '11:30': ['Cancelled', 'Patient is unwell'],
    '13:00': ['Scheduled', ''],
    '14:30': ['Scheduled', ''],
    '15:30': ['Scheduled', ''],
  }

  for (const [key, plan] of Object.entries(doctorPlans)) {
    if (!plan.hours) continue
    const doctorId = doctorIdOf(plan.name)
    const pool = key === 'children' ? childIds : adultIds
    for (let offset = -28; offset <= 13; offset++) {
      const date = addDays(anchor, offset)
      if (!plan.hours.days.includes(weekdayOf(date))) continue
      if (away.rows.some((row) => row.DoctorId === doctorId && row.FirstDay <= date && date <= row.LastDay)) continue
      for (const time of slotsOf(plan.hours)) {
        const at = clinicInstant(date, time)
        const when = Date.parse(at)
        if (busySlots.has(`${doctorId}@${at}`)) continue
        if (plan.bookable === false && when > now) continue
        let status: string
        let reason: string | null = null
        const fixed = key === 'busy' && date === anchor ? fixedToday[time] : undefined
        if (key === 'busy' && date === anchor) {
          if (!fixed) continue
          status = fixed[0]
          reason = fixed[1] || null
        } else {
          const density = key === 'busy' && offset > -7 && offset < 7 ? 0.62 : when < now ? 0.38 : 0.28
          if (draw() > density) continue
          const roll = draw()
          if (when < now) {
            const recent = offset >= -1
            status = recent && roll < 0.35 ? 'Scheduled' : roll < 0.04 ? 'Scheduled' : roll < 0.14 ? 'NoShow' : roll < 0.26 ? 'Cancelled' : 'Completed'
          } else {
            status = roll < 0.1 ? 'Cancelled' : 'Scheduled'
          }
          if (status === 'Cancelled') reason = pick(reasons)
        }
        const createdAt = Math.min(when - (1 + Math.floor(draw() * 13)) * 86_400_000 - Math.floor(draw() * 8) * 3_600_000, now - 3_600_000)
        const cancelledAt =
          status === 'Cancelled'
            ? Math.max(createdAt + 600_000, Math.min(createdAt + Math.floor((when - createdAt) * (0.3 + draw() * 0.6)), now - 600_000 - Math.floor(draw() * 40) * 3_600_000))
            : null
        busySlots.add(`${doctorId}@${at}`)
        visits.push({
          doctorId,
          patientId: pick(pool),
          at,
          status,
          reason,
          created: new Date(createdAt).toISOString(),
          cancelled: cancelledAt === null ? null : new Date(cancelledAt).toISOString(),
          deskId: deskIds[visits.length % deskIds.length] ?? 0,
        })
      }
    }
  }

  const before = await client.query<{ max: number | null }>(`SELECT max("Id") AS max FROM "Appointments"`)
  await client.query(
    `INSERT INTO "Appointments" ("DoctorId", "PatientId", "TimeOfAppointment", "Status", "CancellationReason", "CreatedAt", "CancelledAt", "CreatedByTheFrontDeskId")
     SELECT * FROM unnest($1::int[], $2::int[], $3::timestamptz[], $4::text[], $5::text[], $6::timestamptz[], $7::timestamptz[], $8::int[])`,
    [
      visits.map((visit) => visit.doctorId),
      visits.map((visit) => visit.patientId),
      visits.map((visit) => visit.at),
      visits.map((visit) => visit.status),
      visits.map((visit) => visit.reason),
      visits.map((visit) => visit.created),
      visits.map((visit) => visit.cancelled),
      visits.map((visit) => visit.deskId),
    ],
  )
  const first = (before.rows[0]?.max ?? 0) + 1
  await client.query(
    `INSERT INTO "AuditLogs" ("Action", "EntityType", "EntityId", "Details", "ActorUserId", "ActorName", "CreatedAt")
     SELECT 'CreateAppointment', 'Appointment', a."Id", 'Created appointment for doctor ' || a."DoctorId", u."Id", u."Name", a."CreatedAt"
     FROM "Appointments" a JOIN "Users" u ON u."Id" = a."CreatedByTheFrontDeskId" WHERE a."Id" >= $1`,
    [first],
  )
  await client.query(
    `INSERT INTO "AuditLogs" ("Action", "EntityType", "EntityId", "Details", "ActorUserId", "ActorName", "CreatedAt")
     SELECT 'ChangeAppointmentStatus', 'Appointment', a."Id",
       'Appointment ' || a."Id" || ' marked ' || CASE a."Status" WHEN 'NoShow' THEN 'no-show' ELSE 'completed' END || ' (was scheduled)',
       u."Id", u."Name", a."TimeOfAppointment" + interval '25 minutes'
     FROM "Appointments" a JOIN "Doctors" d ON d."Id" = a."DoctorId" JOIN "Users" u ON u."Id" = d."UserId"
     WHERE a."Id" >= $1 AND a."Status" IN ('Completed', 'NoShow')`,
    [first],
  )
  await client.query(
    `INSERT INTO "AuditLogs" ("Action", "EntityType", "EntityId", "Details", "ActorUserId", "ActorName", "CreatedAt")
     SELECT 'CancelAppointment', 'Appointment', a."Id", 'Cancelled appointment ' || a."Id" || '. Reason: ' || a."CancellationReason",
       u."Id", u."Name", a."CancelledAt"
     FROM "Appointments" a JOIN "Users" u ON u."Id" = a."CreatedByTheFrontDeskId" WHERE a."Id" >= $1 AND a."Status" = 'Cancelled'`,
    [first],
  )
}

async function describe(client: pg.Client, anchor: string, anchorNow: Date): Promise<VisualClinic> {
  const departments = await client.query<{ Id: number; Department: string }>(`SELECT "Id", "Department" FROM "Departments"`)
  const departmentIds = Object.fromEntries(departments.rows.map((row) => [row.Department, row.Id]))
  const doctorRows = await client.query<{ Id: number; UserId: number; Name: string; DepartmentId: number }>(
    `SELECT d."Id", d."UserId", u."Name", d."DepartmentId" FROM "Doctors" d JOIN "Users" u ON u."Id" = d."UserId"`,
  )
  const account = (name: string): VisualAccount => ({ name, password, shownAs: personName(name) })
  const doctor = (key: keyof VisualClinic['doctors']): VisualDoctor => {
    const plan = doctorPlans[key]
    const row = doctorRows.rows.find((item) => item.Name === plan.name)
    if (!row) throw new Error(`${plan.name} is missing`)
    return { ...account(plan.name), doctorId: row.Id, userId: row.UserId, department: plan.department, departmentId: row.DepartmentId }
  }
  const patientId = async (name: string) => {
    const result = await client.query<{ Id: number }>(`SELECT "Id" FROM "Patients" WHERE "Name" = $1`, [name])
    return result.rows[0]?.Id ?? 0
  }
  const busy = doctor('busy')
  const appointment = async (where: string, values: unknown[]) => {
    const result = await client.query<{ Id: number }>(`SELECT a."Id" FROM "Appointments" a WHERE ${where} ORDER BY a."Id" LIMIT 1`, values)
    return result.rows[0]?.Id ?? 0
  }
  const at = (time: string) => clinicInstant(anchor, time)
  const later = [anchor, clinicToday()].sort().at(-1) ?? anchor
  return {
    anchor,
    now: anchorNow,
    bookingDay: nextWorkingDay(later, doctorPlans.busy.hours?.days ?? weekdays),
    desk: account(deskNames[0] ?? ''),
    pending: account(pendingNames[0] ?? ''),
    doctors: {
      busy,
      away: doctor('away'),
      unscheduled: doctor('unscheduled'),
      paused: doctor('paused'),
      children: doctor('children'),
      internal: doctor('internal'),
    },
    departments: departmentIds,
    patients: {
      latin: await patientId(apiPatients.moved.name),
      cyrillic: await patientId('Йордан Кирилов'),
      long: await patientId(apiPatients.long.name),
      child: await patientId(children[0] ?? ''),
    },
    appointments: {
      upcoming: await appointment(`a."DoctorId" = $1 AND a."TimeOfAppointment" = $2`, [busy.doctorId, at('11:00')]),
      unmarked: await appointment(`a."DoctorId" = $1 AND a."TimeOfAppointment" = $2`, [busy.doctorId, at('10:00')]),
      seen: await appointment(`a."DoctorId" = $1 AND a."TimeOfAppointment" = $2`, [busy.doctorId, at('09:30')]),
      ghost: await appointment(`a."PatientId" = $1`, [await patientId(apiPatients.cancelled.name)]),
      moved: await appointment(`a."PatientId" = $1`, [await patientId(apiPatients.moved.name)]),
    },
  }
}

export async function seedVisualClinic(): Promise<VisualClinic> {
  const anchor = visualAnchor()
  const anchorNow = new Date(clinicInstant(anchor, '10:40'))
  return withDatabase(async (client) => {
    await client.query('SELECT pg_advisory_lock(20261208)')
    try {
      if (!(await seeded(client))) {
        await buildStructure(anchor, anchorNow)
        await addVisits(client, anchor, anchorNow)
        await ensureDemoAccounts({ 'X-Forwarded-For': freshAddress() })
      }
      return await describe(client, anchor, anchorNow)
    } finally {
      await client.query('SELECT pg_advisory_unlock(20261208)')
    }
  })
}
