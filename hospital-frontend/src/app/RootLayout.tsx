import { Outlet, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { RouterProvider } from 'react-aria-components'
import { sessionExpiredEvent } from '../api/client'
import { refreshSession } from '../data/session'
import { ToastRegion } from '../ui/ToastRegion'
import { toast } from '../ui/toastQueue'
import { LiveRegion } from './LiveRegion'
import { queryClient } from './queryClient'

export function RootLayout() {
  const router = useRouter()

  useEffect(() => {
    const onExpired = () => {
      refreshSession()
      queryClient.clear()
      toast.clear()
      const location = router.state.location
      if (location.pathname === '/sign-in') return
      void router.navigate({ to: '/sign-in', search: { reason: 'expired', next: location.href }, replace: true })
    }
    window.addEventListener(sessionExpiredEvent, onExpired)
    return () => window.removeEventListener(sessionExpiredEvent, onExpired)
  }, [router])

  return (
    <RouterProvider
      navigate={(to, options) => router.navigate({ ...to, ...options })}
      useHref={(to) => router.history.createHref(router.buildLocation(to).publicHref)}
    >
      <Outlet />
      <ToastRegion />
      <LiveRegion />
    </RouterProvider>
  )
}
