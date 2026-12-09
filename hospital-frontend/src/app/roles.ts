import type { UserRole } from '../api/client'
import type { IconName } from '../ui/icons'

export type NavKey = 'reception' | 'patients' | 'myDay' | 'overview' | 'departments' | 'doctors' | 'staff' | 'auditLog'

export type AppPath =
  | '/reception'
  | '/patients'
  | '/my-day'
  | '/admin'
  | '/admin/departments'
  | '/admin/doctors'
  | '/admin/users'
  | '/admin/audit-log'

export type NavItem = { key: NavKey; to: AppPath; icon: IconName }

const desk: NavItem[] = [
  { key: 'reception', to: '/reception', icon: 'calendar' },
  { key: 'patients', to: '/patients', icon: 'patientCard' },
]

const doctor: NavItem[] = [{ key: 'myDay', to: '/my-day', icon: 'today' }]

const admin: NavItem[] = [
  { key: 'overview', to: '/admin', icon: 'grid' },
  { key: 'departments', to: '/admin/departments', icon: 'building' },
  { key: 'doctors', to: '/admin/doctors', icon: 'stethoscope' },
  { key: 'staff', to: '/admin/users', icon: 'people' },
  { key: 'auditLog', to: '/admin/audit-log', icon: 'document' },
]

export function isDesk(role: UserRole | null | undefined) {
  return role === 'FrontDesk' || role === 'DemoFrontDesk'
}

export function isAdmin(role: UserRole | null | undefined) {
  return role === 'Admin' || role === 'DemoAdmin'
}

export function hasSearch(role: UserRole | null | undefined) {
  return isDesk(role) || isAdmin(role)
}

export function navItemsOf(role: UserRole | null | undefined): NavItem[] {
  if (isDesk(role)) return desk
  if (role === 'Doctor') return doctor
  if (isAdmin(role)) return admin
  return []
}

export function homeOf(role: UserRole | null | undefined) {
  if (isDesk(role)) return '/reception' as const
  if (role === 'Doctor') return '/my-day' as const
  if (isAdmin(role)) return '/admin' as const
  return '/no-access' as const
}

export type Area = 'desk' | 'doctor' | 'admin'

export function canEnter(role: UserRole | null | undefined, area: Area) {
  if (area === 'desk') return isDesk(role)
  if (area === 'doctor') return role === 'Doctor'
  return isAdmin(role)
}

export function isSafeNext(next: unknown): next is string {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/sign-in') && next.length < 500
}

export function areaOfPath(path: string): Area | null {
  if (path.startsWith('/reception') || path.startsWith('/patients')) return 'desk'
  if (path.startsWith('/my-day')) return 'doctor'
  if (path.startsWith('/admin')) return 'admin'
  return null
}
