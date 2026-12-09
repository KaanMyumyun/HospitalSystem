import { QueryClient } from '@tanstack/react-query'
import { retryDelay, shouldRetryMutation, shouldRetryQuery } from './retry'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        retry: shouldRetryQuery,
        retryDelay,
        refetchOnWindowFocus: true,
      },
      mutations: {
        retry: shouldRetryMutation,
        retryDelay,
      },
    },
  })
}
