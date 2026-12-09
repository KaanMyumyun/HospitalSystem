import type { Messages } from '../../i18n/en'
import type { PatientFieldProblems } from '../../lib/patientFields'

export type PatientFieldMessages = { name?: string; dateOfBirth?: string; phone?: string }

export function patientFieldMessages(problems: PatientFieldProblems, t: Messages): PatientFieldMessages {
  const messages: PatientFieldMessages = {}
  if (problems.name) messages.name = problems.name === 'required' ? t.patientFields.nameRequired : t.patientFields.nameTooLong
  if (problems.dateOfBirth) {
    const kind = problems.dateOfBirth
    messages.dateOfBirth = kind === 'required' ? t.patientFields.dobRequired : kind === 'future' ? t.patientFields.dobFuture : t.patientFields.dobTooEarly
  }
  if (problems.phone) messages.phone = problems.phone === 'required' ? t.patientFields.phoneRequired : t.patientFields.phoneInvalid
  return messages
}
