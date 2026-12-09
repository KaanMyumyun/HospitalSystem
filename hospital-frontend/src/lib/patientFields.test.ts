import { describe, expect, it } from 'vitest'
import { hasProblems, patientFieldProblems } from './patientFields'

const today = '2026-12-08'

describe('patientFieldProblems', () => {
  it('accepts a complete patient', () => {
    const problems = patientFieldProblems({ name: 'Ivan Petrov', dateOfBirth: '1980-03-12', phone: '+359 88 812 3456' }, today)
    expect(problems).toEqual({})
    expect(hasProblems(problems)).toBe(false)
  })

  it('asks for every missing field', () => {
    expect(patientFieldProblems({ name: '  ', dateOfBirth: null, phone: '' }, today)).toEqual({
      name: 'required',
      dateOfBirth: 'required',
      phone: 'required',
    })
  })

  it('rejects names longer than the server allows', () => {
    expect(patientFieldProblems({ name: 'x'.repeat(51), dateOfBirth: '1980-03-12', phone: '0888123456' }, today).name).toBe('tooLong')
  })

  it('rejects a birth date after today and an impossible date', () => {
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '2026-12-09', phone: '0888123456' }, today).dateOfBirth).toBe('future')
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '2026-02-30', phone: '0888123456' }, today).dateOfBirth).toBe('required')
  })

  it('rejects a birth year before 1900, as left by a half-typed year', () => {
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '0198-04-02', phone: '0888123456' }, today).dateOfBirth).toBe('tooEarly')
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '1900-01-01', phone: '0888123456' }, today).dateOfBirth).toBeUndefined()
  })

  it('accepts today as a birth date', () => {
    expect(patientFieldProblems({ name: 'A', dateOfBirth: today, phone: '0888123456' }, today).dateOfBirth).toBeUndefined()
  })

  it('checks phone digits and characters', () => {
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '1980-03-12', phone: '12345' }, today).phone).toBe('invalid')
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '1980-03-12', phone: '0888 abc 456' }, today).phone).toBe('invalid')
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '1980-03-12', phone: '1234567890123456' }, today).phone).toBe('invalid')
    expect(patientFieldProblems({ name: 'A', dateOfBirth: '1980-03-12', phone: '(02) 987-6543' }, today).phone).toBeUndefined()
  })
})
