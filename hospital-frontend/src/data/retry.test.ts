import { describe, expect, it } from 'vitest'
import { ApiError, NetworkError, RequestTimeoutError, ServiceBusyError, TooManyRequestsError } from '../api/client'
import { retryDelay, shouldRetryMutation, shouldRetryQuery } from './retry'

describe('retry rules', () => {
  it('retries a read twice when the server asks to slow down or is busy', () => {
    const busy = new TooManyRequestsError('Too many requests', 3)
    expect(shouldRetryQuery(0, busy)).toBe(true)
    expect(shouldRetryQuery(1, busy)).toBe(true)
    expect(shouldRetryQuery(2, busy)).toBe(false)
    expect(shouldRetryQuery(0, new ServiceBusyError('Busy', 503, null))).toBe(true)
  })

  it('retries a read once after a network failure, and a change never', () => {
    expect(shouldRetryQuery(0, new NetworkError('down'))).toBe(true)
    expect(shouldRetryQuery(1, new RequestTimeoutError('slow'))).toBe(false)
    expect(shouldRetryMutation(0, new NetworkError('down'))).toBe(false)
  })

  it('retries a change once only when the server refused it before doing anything', () => {
    expect(shouldRetryMutation(0, new TooManyRequestsError('Too many requests', null))).toBe(true)
    expect(shouldRetryMutation(1, new TooManyRequestsError('Too many requests', null))).toBe(false)
  })

  it('never retries an answer the server meant', () => {
    expect(shouldRetryQuery(0, new ApiError('Doctor not found', 404))).toBe(false)
    expect(shouldRetryMutation(0, new ApiError('Doctor already booked for that time slot', 409))).toBe(false)
  })

  it('waits as long as the server asks', () => {
    expect(retryDelay(1, new TooManyRequestsError('x', 7))).toBe(7000)
    expect(retryDelay(1, new TooManyRequestsError('x', null))).toBe(5000)
    expect(retryDelay(1, new ServiceBusyError('x', 503, null))).toBe(2000)
    expect(retryDelay(1, new NetworkError('x'))).toBe(2000)
  })
})
