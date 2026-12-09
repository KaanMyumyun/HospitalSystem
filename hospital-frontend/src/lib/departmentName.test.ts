import { describe, expect, it } from 'vitest'
import { departmentNameProblem } from './departmentName'

describe('departmentNameProblem', () => {
  it('asks for a name of 3 to 100 characters, ignoring outer spaces', () => {
    expect(departmentNameProblem('   ')).toBe('required')
    expect(departmentNameProblem(' ENT ')).toBeNull()
    expect(departmentNameProblem(' Уш ')).toBe('tooShort')
    expect(departmentNameProblem('x'.repeat(100))).toBeNull()
    expect(departmentNameProblem('x'.repeat(101))).toBe('tooLong')
  })
})
