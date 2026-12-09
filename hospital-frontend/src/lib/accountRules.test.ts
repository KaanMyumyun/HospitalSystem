import { describe, expect, it } from 'vitest'
import { passwordProblem, usernameProblem } from './accountRules'

describe('usernameProblem', () => {
  it('accepts the server pattern', () => {
    expect(usernameProblem('maria.ivanova')).toBeNull()
    expect(usernameProblem('dr_petrov-2')).toBeNull()
  })

  it('asks for a name and rejects what the server refuses', () => {
    expect(usernameProblem('  ')).toBe('required')
    expect(usernameProblem('ab')).toBe('invalid')
    expect(usernameProblem('1abc')).toBe('invalid')
    expect(usernameProblem('мария')).toBe('invalid')
    expect(usernameProblem('maria ivanova')).toBe('invalid')
    expect(usernameProblem(`a${'b'.repeat(40)}`)).toBe('invalid')
  })
})

describe('passwordProblem', () => {
  it('needs at least eight characters', () => {
    expect(passwordProblem('1234567')).toBe('short')
    expect(passwordProblem('12345678')).toBeNull()
  })
})
