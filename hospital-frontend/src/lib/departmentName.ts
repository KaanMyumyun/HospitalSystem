export type DepartmentNameProblem = 'required' | 'tooShort' | 'tooLong'

export function departmentNameProblem(name: string): DepartmentNameProblem | null {
  const trimmed = name.trim()
  if (!trimmed) return 'required'
  if (trimmed.length < 3) return 'tooShort'
  if (trimmed.length > 100) return 'tooLong'
  return null
}
