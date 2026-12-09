import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { loadAuditLogs, loadUsers } from '../api/client'
import { budget } from './budget'
import { useCan } from './can'
import { keys } from './keys'

export function userListQuery(q: string, page: number) {
  return queryOptions({
    queryKey: keys.userList(q, page),
    queryFn: ({ signal }) => budget.run(() => loadUsers(q, page, signal), signal),
  })
}

export function useUserList(q: string, page: number) {
  const can = useCan()
  return useQuery({
    ...userListQuery(q, page),
    enabled: can.readUsers,
    placeholderData: keepPreviousData,
  })
}

export function usePendingUsers() {
  const can = useCan()
  return useQuery({
    queryKey: keys.pendingUsers,
    queryFn: ({ signal }) => budget.run(() => loadUsers('Pending', 1, signal), signal),
    enabled: can.readUsers,
    select: (page) => page.items.filter((user) => user.role === 'Pending'),
  })
}

export function useAuditList(q: string, page: number) {
  const can = useCan()
  return useQuery({
    queryKey: keys.auditList(q, page),
    queryFn: ({ signal }) => budget.run(() => loadAuditLogs(q, page, signal), signal),
    enabled: can.readAudit,
    placeholderData: keepPreviousData,
  })
}

export function useSignInProblems(since: number) {
  const can = useCan()
  return useQuery({
    queryKey: keys.signInProblems,
    queryFn: ({ signal }) => budget.run(() => loadAuditLogs('SignIn', 1, signal), signal),
    enabled: can.readAudit,
    select: (page) =>
      page.items.filter(
        (entry) => /^SignIn(Failed|Locked)$/.test(entry.action) && new Date(entry.createdAt).getTime() >= since,
      ),
  })
}
