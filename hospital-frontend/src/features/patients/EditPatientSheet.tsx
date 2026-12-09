import { useId, useState } from 'react'
import type { PatientDetailsDto } from '../../api/client'
import { useUpdatePatient } from '../../data/mutations'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { hasProblems, patientFieldProblems } from '../../lib/patientFields'
import { Button } from '../../ui/Button'
import { DateField } from '../../ui/DateField'
import { Pictogram } from '../../ui/Pictogram'
import { SideSheet } from '../../ui/SideSheet'
import { TextField } from '../../ui/TextField'
import { toast } from '../../ui/toastQueue'
import { patientFieldMessages, type PatientFieldMessages } from '../shared/patientFieldMessages'
import styles from './Patients.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

type Props = { patient: PatientDetailsDto; today: string; onClose: () => void }

export function EditPatientSheet({ patient, today, onClose }: Props) {
  const { t } = useI18n()
  const formId = useId()
  const update = useUpdatePatient()
  const [name, setName] = useState(patient.name)
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(patient.dateOfBirth)
  const [phone, setPhone] = useState(patient.phoneNumber)
  const [errors, setErrors] = useState<PatientFieldMessages>({})
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const [failure, setFailure] = useState<string | null>(null)
  const dirty = name !== patient.name || dateOfBirth !== patient.dateOfBirth || phone !== patient.phoneNumber

  const save = async () => {
    const problems = patientFieldProblems({ name, dateOfBirth, phone }, today)
    setErrors(patientFieldMessages(problems, t))
    if (hasProblems(problems) || !dateOfBirth) {
      focusInvalid()
      return
    }
    if (!dirty) {
      onClose()
      return
    }
    setFailure(null)
    try {
      await update.mutateAsync({ patientId: patient.patientId, input: { name: name.trim(), phoneNumber: phone.trim(), dateOfBirth } })
      toast.success(t.patients.saved(name.trim()))
      onClose()
    } catch (error) {
      setFailure(describeError(error))
    }
  }

  return (
    <SideSheet
      isOpen
      onClose={onClose}
      title={t.patients.editTitle}
      eyebrow={patient.name}
      dirty={dirty && !update.isPending}
      footer={
        <>
          <Button variant="secondary" onPress={onClose} isDisabled={update.isPending}>
            {t.common.close}
          </Button>
          <Button variant="primary" type="submit" form={formId} icon="check" isPending={update.isPending}>
            {t.patients.save}
          </Button>
        </>
      }
    >
      <form
        ref={formRef}
        id={formId}
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        {failure && (
          <p className={styles.formError} role="alert">
            <Pictogram name="alert" />
            {failure}
          </p>
        )}
        <TextField label={t.patientFields.name} value={name} onChange={setName} errorMessage={errors.name} maxLength={50} isRequired autoComplete="off" />
        <DateField label={t.patientFields.dateOfBirth} value={dateOfBirth} onChange={setDateOfBirth} errorMessage={errors.dateOfBirth} max={today} isRequired />
        <TextField
          label={t.patientFields.phone}
          value={phone}
          onChange={setPhone}
          errorMessage={errors.phone}
          inputMode="tel"
          maxLength={20}
          isRequired
          autoComplete="off"
        />
      </form>
    </SideSheet>
  )
}
