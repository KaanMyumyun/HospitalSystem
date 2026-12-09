import type * as Api from '../api-schema'
import { setClinicTimeZone, toClinicIsoString } from '../lib/clinicTime'
import { parseBody, tooManyRequestsMessage, unreadableResponseMessage } from '../lib/http'
import { newId } from '../lib/id'
import { tokenExpiry } from '../lib/session'

export type UserRole = Api.UserRole
export type LoginResult = Api.LoginResultDto
export type DepartmentDto = Api.ViewDepartmentDto
export type DoctorDto = Api.DoctorDisplayDto
export type UserDto = Api.UserDisplayDto
export type UsersPage = Api.UserDisplayDtoPagedResult
export type ScheduleDto = Api.ViewSchedule
export type AppointmentStatus = Api.AppointmentStatus
export type AppointmentDto = Api.ViewAppointmentDto
export type CreateAppointmentInput = Api.CreateAppointmentDto
export type PatientMatchDto = Api.PatientMatchDto
export type CreateScheduleInput = Api.CreateSchedule
export type ChangeScheduleInput = Api.ChangeScheduleDto
export type TimeOffDto = Api.TimeOffDto
export type AddTimeOffInput = Pick<Api.AddTimeOffDto, 'firstDay' | 'lastDay' | 'reason'>
export type DayOfWeek = Api.DayOfWeek
export type AffectedAppointmentDto = Api.AffectedAppointmentDto
export type PatientSummaryDto = Api.PatientSummaryDto
export type PatientsPage = Api.PatientSummaryDtoPagedResult
export type PatientDetailsDto = Api.PatientDetailsDto
export type PatientAppointmentDto = Api.PatientAppointmentDto
export type UpdatePatientInput = Api.UpdatePatientDto
export type AuditLogEntryDto = Api.AuditLogEntryDto
export type AuditLogPage = Api.AuditLogEntryDtoPagedResult
export type AppointmentHistoryEntryDto = Api.AppointmentHistoryEntryDto

export type CancelAffected = { cancelAffectedAppointments: true; cancellationReason: string }

export const usersPageSize = 50
export const pageSize = 50

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ApiError'
    this.status = status
  }
}

export class NetworkError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NetworkError'
  }
}

export class RequestTimeoutError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'RequestTimeoutError'
  }
}

export class SessionExpiredError extends ApiError {
  constructor(message: string) {
    super(message, 401)
    this.name = 'SessionExpiredError'
  }
}

export class ForbiddenError extends ApiError {
  readonly demo: boolean

  constructor(message: string, demo: boolean) {
    super(message, 403)
    this.name = 'ForbiddenError'
    this.demo = demo
  }
}

export class TooManyRequestsError extends ApiError {
  readonly retryAfterSeconds: number | null

  constructor(message: string, retryAfter: number | null) {
    super(message, 429)
    this.name = 'TooManyRequestsError'
    this.retryAfterSeconds = retryAfter
  }
}

export class ServiceBusyError extends ApiError {
  readonly retryAfterSeconds: number | null

  constructor(message: string, status: number, retryAfter: number | null) {
    super(message, status)
    this.name = 'ServiceBusyError'
    this.retryAfterSeconds = retryAfter
  }
}

export class PossiblePatientMatchError extends ApiError {
  readonly matches: PatientMatchDto[]

  constructor(message: string, matches: PatientMatchDto[]) {
    super(message, 409)
    this.name = 'PossiblePatientMatchError'
    this.matches = matches
  }
}

export class AffectedBookingsError extends ApiError {
  readonly count: number
  readonly bookings: AffectedAppointmentDto[]

  constructor(message: string, count: number, bookings: AffectedAppointmentDto[]) {
    super(message, 409)
    this.name = 'AffectedBookingsError'
    this.count = count
    this.bookings = bookings
  }
}

function retryAfterSeconds(header: string | null) {
  const seconds = Number(header)
  return header && Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null
}

type Outcome = { isSuccess: boolean; error: string | null }
type DataOutcome = Outcome & { data: unknown }

const API_ORIGIN = resolveApiOrigin(import.meta.env.VITE_API_URL)

function resolveApiOrigin(value?: string) {
  const base = (value?.trim() || 'http://localhost:5272/api').replace(/\/+$/, '')
  return base.endsWith('/api') ? base.slice(0, -4) : base
}

function apiUrl(path: string) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${API_ORIGIN}${cleanPath.startsWith('/api/') ? cleanPath : `/api${cleanPath}`}`
}

const tokenStorageKey = 'hospital-frontend-token'
const roleStorageKey = 'hospital-frontend-role'
const sessionIdStorageKey = 'hospital-frontend-session'
const timeZoneStorageKey = 'hospital-frontend-time-zone'

export function removeLegacySession() {
  for (const key of [tokenStorageKey, roleStorageKey]) localStorage.removeItem(key)
}

export function restoreClinicTimeZone() {
  setClinicTimeZone(sessionStorage.getItem(timeZoneStorageKey))
}

function storeClinicTimeZone(timeZone: string | null | undefined) {
  if (!timeZone) return
  sessionStorage.setItem(timeZoneStorageKey, timeZone)
  setClinicTimeZone(timeZone)
}
const unreachableMessage = "Can't reach the server. Check the connection and try again in a moment."
const requestTimeoutMs = 15000
const signInTimeoutMs = 90_000

export const sessionExpiredEvent = 'hospital-frontend:session-expired'

export type StoredSession = { id: string; token: string; role: UserRole }

export function getStoredSession(): StoredSession | null {
  const token = sessionStorage.getItem(tokenStorageKey)
  const role = sessionStorage.getItem(roleStorageKey) as UserRole | null
  if (!token || !role) return null
  return { id: sessionStorage.getItem(sessionIdStorageKey) ?? token, token, role }
}

export function storeSession(token: string, role: UserRole, timeZone?: string | null) {
  sessionStorage.setItem(sessionIdStorageKey, newId())
  sessionStorage.setItem(tokenStorageKey, token)
  sessionStorage.setItem(roleStorageKey, role)
  storeClinicTimeZone(timeZone)
}

function replaceToken(session: StoredSession, token: string) {
  if (getStoredSession()?.id !== session.id) return
  sessionStorage.setItem(sessionIdStorageKey, session.id)
  sessionStorage.setItem(tokenStorageKey, token)
}

export function clearSession() {
  for (const key of [sessionIdStorageKey, tokenStorageKey, roleStorageKey, timeZoneStorageKey]) {
    sessionStorage.removeItem(key)
  }
}

export function isDemoRole(role: UserRole | null | undefined) {
  return role === 'DemoAdmin' || role === 'DemoFrontDesk'
}

export function wakeApi() {
  if (!API_ORIGIN) return
  void fetch(`${API_ORIGIN}/health/ready`, { mode: 'no-cors', cache: 'no-store' }).catch(() => undefined)
}

export async function probeApi(signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(signInTimeoutMs)
  await fetch(`${API_ORIGIN}/health/ready`, {
    mode: 'no-cors',
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
}

export async function login(name: string, password: string): Promise<LoginResult> {
  return signIn('/api/auth/login', { name, password } satisfies Api.LoginDto)
}

export async function demoLogin(role: 'DemoAdmin' | 'DemoFrontDesk'): Promise<LoginResult> {
  return signIn('/api/auth/demo-login', { role } satisfies Api.DemoLoginDto)
}

async function signIn(path: string, body: Api.LoginDto | Api.DemoLoginDto): Promise<LoginResult> {
  try {
    const result = await request<LoginResult>(path, { method: 'POST', body: JSON.stringify(body) }, signInTimeoutMs)

    if (result.isSuccess && result.token && result.role) {
      storeSession(result.token, result.role, result.timeZone)
    }

    return result
  } catch (error) {
    return { isSuccess: false, token: null, role: null, error: getErrorMessage(error), timeZone: null }
  }
}

const renewWhenLeftMs = 50 * 60_000
const renewRetryMs = 60_000
let renewal: Promise<void> | null = null
let renewRetryAt = 0
const refusedTokens = new Set<string>()

export function renewSessionIfDue(): Promise<void> {
  const session = getStoredSession()
  const now = Date.now()
  if (!session || renewal || isDemoRole(session.role) || refusedTokens.has(session.token) || now < renewRetryAt) {
    return renewal ?? Promise.resolve()
  }
  const expires = tokenExpiry(session.token)
  if (expires === null || expires - now > renewWhenLeftMs) return Promise.resolve()

  renewal = renew(session).finally(() => {
    renewal = null
  })
  return renewal
}

async function renew(session: StoredSession) {
  try {
    const response = await fetch(apiUrl('/api/auth/refresh'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
      signal: AbortSignal.timeout(requestTimeoutMs),
    })
    if (response.status === 403) refusedTokens.add(session.token)
    if (!response.ok) {
      if (response.status !== 403 && response.status !== 401) renewRetryAt = Date.now() + renewRetryMs
      return
    }
    const result = parseBody(await response.text()).payload as LoginResult | null
    if (result?.token && getStoredSession()?.token === session.token) {
      replaceToken(session, result.token)
      storeClinicTimeZone(result.timeZone)
    }
  } catch {
    renewRetryAt = Date.now() + renewRetryMs
  }
}

export async function loadHospitalData(signal?: AbortSignal) {
  const [departments, doctors, schedules] = await Promise.all([
    getData<Api.ViewDepartmentDtoListServiceResult>('/api/departments', signal),
    getData<Api.DoctorDisplayDtoListServiceResult>('/api/doctors', signal),
    getData<Api.ViewScheduleListServiceResult>('/api/schedules', signal),
  ])

  return { departments, doctors, schedules }
}

export async function loadDepartments(signal?: AbortSignal) {
  return getData<Api.ViewDepartmentDtoListServiceResult>('/api/departments', signal)
}

export async function loadDoctors(signal?: AbortSignal) {
  return getData<Api.DoctorDisplayDtoListServiceResult>('/api/doctors', signal)
}

export async function loadSchedules(signal?: AbortSignal) {
  return getData<Api.ViewScheduleListServiceResult>('/api/schedules', signal)
}

export async function loadAppointments(doctorId: number, from: Date, to: Date, signal?: AbortSignal) {
  const query = new URLSearchParams({
    doctorId: String(doctorId),
    from: toClinicIsoString(from),
    to: toClinicIsoString(to),
  })
  return getData<Api.ViewAppointmentDtoListServiceResult>(`/api/appointments?${query}`, signal)
}

export async function loadAppointmentHistory(appointmentId: number, signal?: AbortSignal) {
  return getData<Api.AppointmentHistoryEntryDtoListServiceResult>(`/api/appointments/${appointmentId}/history`, signal)
}

export async function loadUsers(search: string, page: number, signal?: AbortSignal): Promise<UsersPage> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(usersPageSize) })
  const term = search.trim().slice(0, 50)
  if (term) query.set('search', term)
  return getData<Api.UserDisplayDtoPagedResultServiceResult>(`/api/users?${query}`, signal)
}

export async function createAppointment(input: CreateAppointmentInput) {
  return send<Api.CreateAppointmentResultDto>('POST', '/api/appointments', input)
}

export async function moveAppointment(appointmentId: number, appointmentTime: Date, doctorId?: number) {
  return send<Api.MoveAppointmentResultDto>(
    'POST',
    `/api/appointments/${appointmentId}/move`,
    { appointmentTime: toClinicIsoString(appointmentTime), doctorId } satisfies Api.MoveAppointmentDto,
  )
}

export async function cancelAppointment(appointmentId: number, reason: string) {
  return send<Api.CancelAppointmentResultDto>(
    'POST',
    `/api/appointments/${appointmentId}/cancel`,
    { reason } satisfies Api.CancelAppointmentDto,
  )
}

export async function createDepartment(name: string) {
  return send<Api.DepartmentActionResultDto>('POST', '/api/departments', { name } satisfies Api.CreateDepartmentDto)
}

export async function changeDepartmentStatus(departmentId: number, isActive: boolean, cancel?: CancelAffected) {
  return send<Api.DepartmentActionResultDto>(
    'PATCH',
    `/api/departments/${departmentId}/status`,
    { isActive, ...cancel } satisfies Api.ChangeDepartmentStatusDto,
  )
}

export async function createUser(name: string, password: string) {
  return send<Api.CreateUserResultDto>('POST', '/api/users', { name, password } satisfies Api.CreateUserDto)
}

export async function changeUserRole(userId: number, newRole: UserRole, departmentId?: number, cancel?: CancelAffected) {
  return send<Api.ChangeRoleResultDto>(
    'PATCH',
    `/api/users/${userId}/role`,
    { newRole, departmentId, ...cancel } satisfies Api.ChangeRoleDto,
  )
}

export async function resetPassword(userId: number, newPassword: string) {
  return send<Api.ResetPasswordResultDto>(
    'PUT',
    `/api/users/${userId}/password`,
    { newPassword } satisfies Api.ResetPasswordDto,
  )
}

export async function changeDoctorStatus(doctor: DoctorDto, isActive: boolean, cancel?: CancelAffected) {
  return send<Api.ChangeDoctorsStatusResult>(
    'PATCH',
    `/api/doctors/${doctor.doctorId}/status`,
    { isActive, ...cancel } satisfies Api.ChangeDoctorStatusDto,
  )
}

export async function changeDoctorDepartment(doctorId: number, departmentId: number) {
  return send<Api.DepartmentActionResultDto>(
    'PATCH',
    `/api/doctors/${doctorId}/department`,
    { departmentId } satisfies Api.ChangeDoctorDepartmentDto,
  )
}

export async function createSchedule(input: CreateScheduleInput) {
  return send<Api.CalendarActionResult>('POST', '/api/schedules', input)
}

export async function changeSchedule(scheduleId: number, input: ChangeScheduleInput, cancel?: CancelAffected) {
  return send<Api.CalendarActionResult>(
    'PUT',
    `/api/schedules/${scheduleId}`,
    { ...input, ...cancel } satisfies Api.ChangeScheduleDto,
  )
}

export async function addTimeOff(scheduleId: number, input: AddTimeOffInput, cancel?: CancelAffected) {
  return send<Api.CalendarActionResult>(
    'POST',
    `/api/schedules/${scheduleId}/time-off`,
    { ...input, ...cancel } satisfies Api.AddTimeOffDto,
  )
}

export async function removeTimeOff(scheduleId: number, timeOffId: number) {
  return send<Api.CalendarActionResult>('DELETE', `/api/schedules/${scheduleId}/time-off/${timeOffId}`)
}

export async function changeAppointmentStatus(appointmentId: number, status: 'Completed' | 'NoShow') {
  return send<Api.AppointmentStatusResultDto>(
    'PATCH',
    `/api/appointments/${appointmentId}/status`,
    { status } satisfies Api.ChangeAppointmentStatusDto,
  )
}

export async function loadMyAppointments(from: Date, to: Date, signal?: AbortSignal) {
  const query = new URLSearchParams({ from: toClinicIsoString(from), to: toClinicIsoString(to) })
  return getData<Api.ViewAppointmentDtoListServiceResult>(`/api/appointments/mine?${query}`, signal)
}

export async function loadPatients(
  search: string,
  page: number,
  signal?: AbortSignal,
  size = pageSize,
): Promise<PatientsPage> {
  return getData<Api.PatientSummaryDtoPagedResultServiceResult>(`/api/patients?${pageQuery(search, page, size)}`, signal)
}

export async function loadPatient(patientId: number, signal?: AbortSignal) {
  return getData<Api.PatientDetailsDtoServiceResult>(`/api/patients/${patientId}`, signal)
}

export async function updatePatient(patientId: number, input: UpdatePatientInput) {
  return send<Api.PatientActionResultDto>('PUT', `/api/patients/${patientId}`, input)
}

export async function loadAuditLogs(search: string, page: number, signal?: AbortSignal): Promise<AuditLogPage> {
  return getData<Api.AuditLogEntryDtoPagedResultServiceResult>(`/api/audit-logs?${pageQuery(search, page)}`, signal)
}

export async function changeOwnPassword(currentPassword: string, newPassword: string) {
  const session = getStoredSession()
  const result = await send<Api.ChangePasswordResultDto>(
    'POST',
    '/api/auth/change-password',
    { currentPassword, newPassword } satisfies Api.ChangePasswordDto,
  )
  if (result.token && session) replaceToken(session, result.token)
  return result
}

function pageQuery(search: string, page: number, size = pageSize) {
  const query = new URLSearchParams({ page: String(page), pageSize: String(size) })
  const term = search.trim().slice(0, 50)
  if (term) query.set('search', term)
  return query
}

export function canListUsers(role: UserRole) {
  return role === 'Admin'
}

async function getData<R extends DataOutcome>(path: string, signal?: AbortSignal): Promise<NonNullable<R['data']>> {
  const result = await request<R>(path, { signal })
  if (!result.isSuccess || result.data == null) {
    throw new ApiError(result.error ?? 'Request failed', 200)
  }
  return result.data
}

async function send<R extends Outcome>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<R> {
  const result = await request<R>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!result.isSuccess) {
    throw new ApiError(result.error ?? 'Operation failed', 200)
  }

  return result
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = requestTimeoutMs): Promise<T> {
  const session = getStoredSession()
  const token = session?.token
  void renewSessionIfDue()

  let response: Response
  try {
    const timeout = AbortSignal.timeout(timeoutMs)
    response = await fetch(apiUrl(path), {
      ...init,
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new RequestTimeoutError('Request timed out. Please try again.', { cause: error })
    }
    if (error instanceof TypeError) {
      throw new NetworkError(unreachableMessage, { cause: error })
    }
    throw error
  }

  const text = await response.text()
  const { payload, isJson } = parseBody(text)

  if (!response.ok) {
    const message =
      payload?.error ??
      payload?.Error ??
      payload?.message ??
      payload?.Message ??
      payload?.title ??
      payload?.Title ??
      getModelStateMessage(payload?.errors ?? payload?.Errors)
    if (response.status === 401 && session) {
      const current = getStoredSession()
      if (current?.id === session.id && current.token === session.token) {
        clearSession()
        window.dispatchEvent(new Event(sessionExpiredEvent))
      }
      throw new SessionExpiredError('Your session has expired. Please sign in again.')
    }
    if (response.status === 403) {
      const demo = isDemoRole(session?.role)
      throw new ForbiddenError(
        demo ? 'Not allowed to do that. Demo accounts are read-only.' : 'Not allowed to do that.',
        demo,
      )
    }
    if (response.status === 429) {
      const header = response.headers.get('Retry-After')
      throw new TooManyRequestsError(tooManyRequestsMessage(header), retryAfterSeconds(header))
    }
    if (response.status === 503) {
      throw new ServiceBusyError(
        isJson && message ? message : unreadableResponseMessage(response.status),
        response.status,
        retryAfterSeconds(response.headers.get('Retry-After')),
      )
    }
    const possibleMatches: unknown = payload?.possibleMatches
    if (response.status === 409 && Array.isArray(possibleMatches) && possibleMatches.length > 0) {
      throw new PossiblePatientMatchError(
        message ?? 'These details partly match a patient on file.',
        possibleMatches as PatientMatchDto[],
      )
    }
    const affected: unknown = payload?.affectedAppointments
    if (response.status === 409 && Array.isArray(affected) && affected.length > 0) {
      throw new AffectedBookingsError(
        message ?? 'This change affects future bookings.',
        typeof payload?.affectedAppointmentCount === 'number' ? payload.affectedAppointmentCount : affected.length,
        affected as AffectedAppointmentDto[],
      )
    }
    if (!isJson) {
      throw new ApiError(unreadableResponseMessage(response.status), response.status)
    }
    throw new ApiError(message ?? `Request failed with ${response.status}`, response.status)
  }

  if (!isJson) {
    throw new ApiError(unreadableResponseMessage(response.status), response.status)
  }

  return payload as T
}

function getModelStateMessage(errors: unknown) {
  if (!errors || typeof errors !== 'object') return null

  const values = Object.values(errors as Record<string, unknown>)
  for (const value of values) {
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
    if (typeof value === 'string') return value
  }

  return null
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Network error'
}
