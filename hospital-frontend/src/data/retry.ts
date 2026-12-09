import { NetworkError, RequestTimeoutError, ServiceBusyError, TooManyRequestsError } from '../api/client'

export function shouldRetryQuery(failureCount: number, error: unknown) {
  if (error instanceof TooManyRequestsError || error instanceof ServiceBusyError) return failureCount < 2
  if (error instanceof NetworkError || error instanceof RequestTimeoutError) return failureCount < 1
  return false
}

export function shouldRetryMutation(failureCount: number, error: unknown) {
  if (error instanceof TooManyRequestsError || error instanceof ServiceBusyError) return failureCount < 1
  return false
}

export function retryDelay(_attempt: number, error: unknown) {
  if (error instanceof TooManyRequestsError) return (error.retryAfterSeconds ?? 5) * 1000
  if (error instanceof ServiceBusyError) return (error.retryAfterSeconds ?? 2) * 1000
  return 2000
}
