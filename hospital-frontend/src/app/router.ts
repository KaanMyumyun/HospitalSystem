import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'
import { getSession, refreshSession } from '../data/session'
import { requestHeadingFocus } from '../ui/focusRequest'
import { canEnter, homeOf, isSafeNext, type Area } from './roles'
import { RootLayout } from './RootLayout'
import { RouteError } from './RouteError'
import { RoutePending } from './RoutePending'
import {
  validateDepartmentsSearch,
  validateDoctorsSearch,
  validateListSearch,
  validateMyDaySearch,
  validateNewDoctorSearch,
  validatePatientsSearch,
  validateReceptionSearch,
  validateSignInSearch,
  validateStaffSearch,
} from './search'

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: lazyRouteComponent(() => import('../features/system/NotFoundRoute'), 'NotFoundRoute'),
})

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  validateSearch: validateSignInSearch,
  beforeLoad: ({ search }) => {
    refreshSession()
    const session = getSession()
    if (session) throw redirect({ href: isSafeNext(search.next) ? search.next : homeOf(session.role), replace: true })
  },
  component: lazyRouteComponent(() => import('../features/signin/SignIn'), 'SignIn'),
})

const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  beforeLoad: ({ location }) => {
    refreshSession()
    if (!getSession()) throw redirect({ to: '/sign-in', search: { next: location.href === '/' ? undefined : location.href }, replace: true })
  },
  component: lazyRouteComponent(() => import('../shell/Shell'), 'Shell'),
})

function guard(area: Area) {
  return () => {
    const session = getSession()
    if (session && !canEnter(session.role, area)) throw redirect({ to: homeOf(session.role), replace: true })
  }
}

const indexRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: homeOf(getSession()?.role), replace: true })
  },
})

const noAccessRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/no-access',
  component: lazyRouteComponent(() => import('../features/system/NoAccess'), 'NoAccess'),
})

const receptionRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/reception',
  validateSearch: validateReceptionSearch,
  beforeLoad: guard('desk'),
  component: lazyRouteComponent(() => import('../features/reception/Reception'), 'Reception'),
})

const patientsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/patients',
  validateSearch: validatePatientsSearch,
  beforeLoad: ({ search }) => {
    guard('desk')()
    if (search.patient) throw redirect({ to: '/patients/$patientId', params: { patientId: String(search.patient) }, replace: true })
  },
  component: lazyRouteComponent(() => import('../features/patients/Patients'), 'Patients'),
})

const patientRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/patients/$patientId',
  beforeLoad: guard('desk'),
  component: lazyRouteComponent(() => import('../features/patients/PatientRecord'), 'PatientRecord'),
})

const myDayRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/my-day',
  validateSearch: validateMyDaySearch,
  beforeLoad: guard('doctor'),
  component: lazyRouteComponent(() => import('../features/myday/MyDay'), 'MyDay'),
})

const overviewRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin',
  beforeLoad: guard('admin'),
  component: lazyRouteComponent(() => import('../features/admin/Overview'), 'Overview'),
})

const departmentsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin/departments',
  validateSearch: validateDepartmentsSearch,
  beforeLoad: guard('admin'),
  component: lazyRouteComponent(() => import('../features/admin/Departments'), 'Departments'),
})

const doctorsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin/doctors',
  validateSearch: validateDoctorsSearch,
  beforeLoad: guard('admin'),
  component: lazyRouteComponent(() => import('../features/admin/Doctors'), 'Doctors'),
})

const newDoctorRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin/doctors/new',
  validateSearch: validateNewDoctorSearch,
  beforeLoad: guard('admin'),
  component: lazyRouteComponent(() => import('../features/admin/NewDoctor'), 'NewDoctor'),
})

const schedulesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin/schedules',
  beforeLoad: () => {
    guard('admin')()
    throw redirect({ to: '/admin/doctors', search: { view: 'hours' }, replace: true })
  },
})

const staffRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin/users',
  validateSearch: validateStaffSearch,
  beforeLoad: guard('admin'),
  component: lazyRouteComponent(() => import('../features/admin/Staff'), 'Staff'),
})

const auditRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/admin/audit-log',
  validateSearch: validateListSearch,
  beforeLoad: guard('admin'),
  component: lazyRouteComponent(() => import('../features/admin/AuditLog'), 'AuditLog'),
})

const devRoutes = import.meta.env.DEV
  ? [
      createRoute({
        getParentRoute: () => appRoute,
        path: '/dev/ui',
        component: lazyRouteComponent(() => import('../features/dev/Gallery'), 'Gallery'),
      }),
    ]
  : []

const routeTree = rootRoute.addChildren([
  signInRoute,
  appRoute.addChildren([
    indexRoute,
    noAccessRoute,
    receptionRoute,
    patientsRoute,
    patientRoute,
    myDayRoute,
    overviewRoute,
    departmentsRoute,
    doctorsRoute,
    newDoctorRoute,
    schedulesRoute,
    staffRoute,
    auditRoute,
    ...devRoutes,
  ]),
])

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  scrollRestoration: true,
  defaultPendingComponent: RoutePending,
  defaultPendingMs: 200,
  defaultPendingMinMs: 300,
  defaultErrorComponent: RouteError,
  defaultPreload: false,
})

router.subscribe('onBeforeNavigate', (event) => {
  if (event.fromLocation && event.pathChanged) requestHeadingFocus()
})

const chunksByArea: Record<Area, (() => Promise<unknown>)[]> = {
  desk: [
    () => import('../features/reception/Reception'),
    () => import('../features/patients/Patients'),
    () => import('../features/patients/PatientRecord'),
  ],
  doctor: [() => import('../features/myday/MyDay')],
  admin: [
    () => import('../features/admin/Overview'),
    () => import('../features/admin/Departments'),
    () => import('../features/admin/Doctors'),
    () => import('../features/admin/Staff'),
    () => import('../features/admin/AuditLog'),
  ],
}

export function preloadArea(area: Area) {
  for (const load of chunksByArea[area]) void load().catch(() => undefined)
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
