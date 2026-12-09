import { describe, expect, it } from 'vitest'
import { departmentCodes } from './departmentCode'

describe('departmentCodes', () => {
  it('takes the first three letters of the name', () => {
    const codes = departmentCodes([
      { id: 1, name: 'Cardiology' },
      { id: 2, name: 'Dermatology' },
      { id: 3, name: 'Pediatrics' },
    ])
    expect([...codes.values()]).toEqual(['CAR', 'DER', 'PED'])
  })

  it('keeps Cyrillic names in Cyrillic', () => {
    expect(departmentCodes([{ id: 1, name: 'Кардиология' }]).get(1)).toBe('КАР')
  })

  it('resolves a clash without changing the code already given', () => {
    const codes = departmentCodes([
      { id: 4, name: 'Neurosurgery' },
      { id: 2, name: 'Neurology' },
    ])
    expect(codes.get(2)).toBe('NEU')
    expect(codes.get(4)).not.toBe('NEU')
    expect(codes.get(4)).toHaveLength(3)
  })

  it('uses initials for a long name whose first word is taken', () => {
    const codes = departmentCodes([
      { id: 1, name: 'Ear clinic' },
      { id: 2, name: 'Ear, Nose and Throat' },
    ])
    expect(codes.get(1)).toBe('EAR')
    expect(codes.get(2)).toBe('ENT')
  })

  it('gives every department a different three-letter code, however many share a name', () => {
    const departments = Array.from({ length: 30 }, (_, index) => ({ id: index + 1, name: 'Cardiology' }))
    const codes = [...departmentCodes(departments).values()]
    expect(new Set(codes).size).toBe(30)
    expect(codes.every((code) => Array.from(code).length === 3)).toBe(true)
  })

  it('copes with short names and names without letters', () => {
    const codes = departmentCodes([
      { id: 1, name: 'ER' },
      { id: 2, name: '123' },
    ])
    expect(codes.get(1)).toBe('ER1')
    expect(codes.get(2)).toHaveLength(3)
  })
})
