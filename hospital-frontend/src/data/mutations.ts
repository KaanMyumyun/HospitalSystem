import { useMutation, type QueryClient, type QueryKey } from '@tanstack/react-query'
import {
  addTimeOff,
  cancelAppointment,
  changeAppointmentStatus,
  changeDepartmentStatus,
  changeDoctorDepartment,
  changeDoctorStatus,
  changeSchedule,
  changeUserRole,
  createAppointment,
  createDepartment,
  createSchedule,
  createUser,
  moveAppointment,
  removeTimeOff,
  resetPassword,
  updatePatient,
  type AddTimeOffInput,
  type AppointmentDto,
  type CancelAffected,
  type ChangeScheduleInput,
  type CreateAppointmentInput,
  type CreateScheduleInput,
  type DoctorDto,
  type PatientDetailsDto,
  type UpdatePatientInput,
  type UserRole,
} from '../api/client'
import { queryClient } from '../app/queryClient'
import { budget } from './budget'
import { keys } from './keys'

function invalidate(client: QueryClient, ...queryKeys: QueryKey[]) {
  return Promise.all(queryKeys.map((queryKey) => client.invalidateQueries({ queryKey })))
}

export function useBook() {
  return useMutation({
    mutationFn: (input: CreateAppointmentInput) => budget.run(() => createAppointment(input)),
    onSettled: (_data, _error, input) =>
      invalidate(
        queryClient,
        input.doctorId ? keys.doctorAppointments(input.doctorId) : keys.appointments,
        keys.patients,
        keys.audit,
      ),
  })
}

export type MoveInput = { appointment: Pick<AppointmentDto, 'appointmentId' | 'doctorId' | 'patientId'>; to: Date; doctorId: number }

export function useMove() {
  return useMutation({
    mutationFn: ({ appointment, to, doctorId }: MoveInput) =>
      budget.run(() => moveAppointment(appointment.appointmentId, to, doctorId === appointment.doctorId ? undefined : doctorId)),
    onSettled: (_data, _error, { appointment, doctorId }) =>
      invalidate(
        queryClient,
        keys.doctorAppointments(appointment.doctorId),
        keys.doctorAppointments(doctorId),
        keys.history(appointment.appointmentId),
        keys.patient(appointment.patientId),
        keys.audit,
      ),
  })
}

export async function moveBack({ appointment, to, doctorId }: MoveInput) {
  await budget.run(() => moveAppointment(appointment.appointmentId, to, doctorId === appointment.doctorId ? undefined : doctorId))
  await invalidate(
    queryClient,
    keys.doctorAppointments(appointment.doctorId),
    keys.doctorAppointments(doctorId),
    keys.history(appointment.appointmentId),
    keys.patient(appointment.patientId),
    keys.audit,
  )
}

export type CancelInput = { appointment: Pick<AppointmentDto, 'appointmentId' | 'doctorId' | 'patientId'>; reason: string }

export function useCancelBooking() {
  return useMutation({
    mutationFn: ({ appointment, reason }: CancelInput) => budget.run(() => cancelAppointment(appointment.appointmentId, reason)),
    onSettled: (_data, _error, { appointment }) =>
      invalidate(
        queryClient,
        keys.doctorAppointments(appointment.doctorId),
        keys.mineAll,
        keys.history(appointment.appointmentId),
        keys.patient(appointment.patientId),
        keys.audit,
      ),
  })
}

export type MarkInput = { appointment: Pick<AppointmentDto, 'appointmentId' | 'doctorId' | 'patientId'>; status: 'Completed' | 'NoShow' }

type Snapshot = [QueryKey, unknown][]

function patchStatus(client: QueryClient, appointmentId: number, status: AppointmentDto['status']): Snapshot {
  const saved: Snapshot = [
    ...client.getQueriesData({ queryKey: keys.appointments }),
    ...client.getQueriesData({ queryKey: keys.mineAll }),
    ...client.getQueriesData({ queryKey: keys.patients }),
  ]
  const update = (list: unknown) =>
    Array.isArray(list)
      ? (list as AppointmentDto[]).map((item) => (item.appointmentId === appointmentId ? { ...item, status } : item))
      : list
  client.setQueriesData({ queryKey: keys.appointments }, update)
  client.setQueriesData({ queryKey: keys.mineAll }, update)
  client.setQueriesData({ queryKey: [...keys.patients, 'record'] }, (record: PatientDetailsDto | undefined) =>
    record?.appointments
      ? { ...record, appointments: record.appointments.map((item) => (item.appointmentId === appointmentId ? { ...item, status } : item)) }
      : record,
  )
  return saved
}

export function useMark() {
  return useMutation({
    mutationFn: ({ appointment, status }: MarkInput) => budget.run(() => changeAppointmentStatus(appointment.appointmentId, status)),
    onMutate: async ({ appointment, status }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: keys.appointments }),
        queryClient.cancelQueries({ queryKey: keys.mineAll }),
      ])
      return patchStatus(queryClient, appointment.appointmentId, status)
    },
    onError: (_error, _input, saved) => {
      for (const [queryKey, data] of saved ?? []) queryClient.setQueryData(queryKey, data)
    },
    onSettled: (_data, _error, { appointment }) =>
      invalidate(
        queryClient,
        keys.doctorAppointments(appointment.doctorId),
        keys.mineAll,
        keys.history(appointment.appointmentId),
        keys.patient(appointment.patientId),
        keys.audit,
      ),
  })
}

export function useUpdatePatient() {
  return useMutation({
    mutationFn: ({ patientId, input }: { patientId: number; input: UpdatePatientInput }) => budget.run(() => updatePatient(patientId, input)),
    onSettled: () => invalidate(queryClient, keys.patients, keys.appointments, keys.audit),
  })
}

function referenceChanged(cancelled: boolean, ...extra: QueryKey[]) {
  const list: QueryKey[] = [...extra, keys.audit]
  if (cancelled) list.push(keys.appointments, keys.patients, keys.mineAll)
  return invalidate(queryClient, ...list)
}

export function useCreateDepartment() {
  return useMutation({
    mutationFn: (name: string) => budget.run(() => createDepartment(name)),
    onSettled: () => referenceChanged(false, keys.departments),
  })
}

export function useDepartmentStatus() {
  return useMutation({
    mutationFn: ({ departmentId, isActive, cancel }: { departmentId: number; isActive: boolean; cancel?: CancelAffected }) =>
      budget.run(() => changeDepartmentStatus(departmentId, isActive, cancel)),
    onSettled: (_data, _error, { cancel }) => referenceChanged(Boolean(cancel), keys.departments, keys.doctors),
  })
}

export function useCreateUser() {
  return useMutation({
    mutationFn: ({ name, password }: { name: string; password: string }) => budget.run(() => createUser(name, password)),
    onSettled: () => referenceChanged(false, keys.users),
  })
}

export function useChangeRole() {
  return useMutation({
    mutationFn: ({ userId, role, departmentId, cancel }: { userId: number; role: UserRole; departmentId?: number; cancel?: CancelAffected }) =>
      budget.run(() => changeUserRole(userId, role, departmentId, cancel)),
    onSettled: (_data, _error, { cancel }) => referenceChanged(Boolean(cancel), keys.users, keys.doctors, keys.schedules),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ userId, password }: { userId: number; password: string }) => budget.run(() => resetPassword(userId, password)),
    onSettled: () => referenceChanged(false, keys.users),
  })
}

export function useDoctorStatus() {
  return useMutation({
    mutationFn: ({ doctor, isActive, cancel }: { doctor: DoctorDto; isActive: boolean; cancel?: CancelAffected }) =>
      budget.run(() => changeDoctorStatus(doctor, isActive, cancel)),
    onSettled: (_data, _error, { cancel }) => referenceChanged(Boolean(cancel), keys.doctors),
  })
}

export function useDoctorDepartment() {
  return useMutation({
    mutationFn: ({ doctorId, departmentId }: { doctorId: number; departmentId: number }) =>
      budget.run(() => changeDoctorDepartment(doctorId, departmentId)),
    onSettled: () => referenceChanged(false, keys.doctors),
  })
}

export function useCreateSchedule() {
  return useMutation({
    mutationFn: (input: CreateScheduleInput) => budget.run(() => createSchedule(input)),
    onSettled: () => referenceChanged(false, keys.schedules),
  })
}

export function useChangeSchedule() {
  return useMutation({
    mutationFn: ({ scheduleId, input, cancel }: { scheduleId: number; input: ChangeScheduleInput; cancel?: CancelAffected }) =>
      budget.run(() => changeSchedule(scheduleId, input, cancel)),
    onSettled: (_data, _error, { cancel }) => referenceChanged(Boolean(cancel), keys.schedules),
  })
}

export function useAddTimeOff() {
  return useMutation({
    mutationFn: ({ scheduleId, input, cancel }: { scheduleId: number; input: AddTimeOffInput; cancel?: CancelAffected }) =>
      budget.run(() => addTimeOff(scheduleId, input, cancel)),
    onSettled: (_data, _error, { cancel }) => referenceChanged(Boolean(cancel), keys.schedules),
  })
}

export function useRemoveTimeOff() {
  return useMutation({
    mutationFn: ({ scheduleId, timeOffId }: { scheduleId: number; timeOffId: number }) => budget.run(() => removeTimeOff(scheduleId, timeOffId)),
    onSettled: () => referenceChanged(false, keys.schedules),
  })
}
