import { isDateInput } from './validation'

const earliestBirth = '1900-01-01'

export type PatientDraft = { name: string; dateOfBirth: string | null; phone: string }

export type PatientFieldProblems = {
  name?: 'required' | 'tooLong'
  dateOfBirth?: 'required' | 'future' | 'tooEarly'
  phone?: 'required' | 'invalid'
}

export function patientFieldProblems(draft: PatientDraft, today: string): PatientFieldProblems {
  const found: PatientFieldProblems = {}
  const name = draft.name.trim()
  if (!name) found.name = 'required'
  else if (name.length > 50) found.name = 'tooLong'
  if (!draft.dateOfBirth || !isDateInput(draft.dateOfBirth)) found.dateOfBirth = 'required'
  else if (draft.dateOfBirth > today) found.dateOfBirth = 'future'
  else if (draft.dateOfBirth < earliestBirth) found.dateOfBirth = 'tooEarly'
  const phone = draft.phone.trim()
  const digits = phone.replace(/\D/g, '').length
  if (!phone) found.phone = 'required'
  else if (!/^\+?[0-9\s().-]+$/.test(phone) || digits < 7 || digits > 15 || phone.length > 20) found.phone = 'invalid'
  return found
}

export function hasProblems(problems: PatientFieldProblems) {
  return Object.keys(problems).length > 0
}
