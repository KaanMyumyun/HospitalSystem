import { useRouter } from '@tanstack/react-router'
import { endSession } from '../data/session'
import { toast } from '../ui/toastQueue'
import { queryClient } from './queryClient'

export function useSignOut() {
  const router = useRouter()
  return () => {
    queryClient.clear()
    toast.clear()
    endSession()
    void router.navigate({ to: '/sign-in', search: { reason: 'signed-out' }, replace: true })
  }
}
