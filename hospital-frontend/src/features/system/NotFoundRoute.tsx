import { Navigate } from '@tanstack/react-router'
import { useSession } from '../../data/session'
import { Shell } from '../../shell/Shell'
import { NotFound } from './NotFound'

export function NotFoundRoute() {
  const session = useSession()
  if (!session) return <Navigate to="/sign-in" replace />
  return (
    <Shell>
      <NotFound />
    </Shell>
  )
}
