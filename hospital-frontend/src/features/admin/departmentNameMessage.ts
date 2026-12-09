import type { Messages } from '../../i18n/en'
import type { DepartmentNameProblem } from '../../lib/departmentName'

export function departmentNameMessage(problem: DepartmentNameProblem, t: Messages) {
  if (problem === 'required') return t.departments.nameRequired
  return problem === 'tooShort' ? t.departments.nameTooShort : t.departments.nameTooLong
}
