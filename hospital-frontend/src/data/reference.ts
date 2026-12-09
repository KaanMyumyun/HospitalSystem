import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { loadDepartments, loadDoctors, loadSchedules } from '../api/client'
import type { DepartmentDto, DoctorDto, ScheduleDto } from '../api/client'
import { useI18n } from '../i18n/useI18n'
import { departmentCodes } from '../lib/departmentCode'
import { departmentHue, personName } from '../lib/names'
import { budget } from './budget'
import { useCan } from './can'
import { keys } from './keys'

const referenceStaleMs = 5 * 60_000

export function departmentsQuery() {
  return {
    queryKey: keys.departments,
    queryFn: ({ signal }: { signal: AbortSignal }) => budget.run(() => loadDepartments(signal), signal),
    staleTime: referenceStaleMs,
  }
}

export function doctorsQuery() {
  return {
    queryKey: keys.doctors,
    queryFn: ({ signal }: { signal: AbortSignal }) => budget.run(() => loadDoctors(signal), signal),
    staleTime: referenceStaleMs,
  }
}

export function schedulesQuery() {
  return {
    queryKey: keys.schedules,
    queryFn: ({ signal }: { signal: AbortSignal }) => budget.run(() => loadSchedules(signal), signal),
    staleTime: referenceStaleMs,
  }
}

export type Zone = { code: string; hue: number }

export type Reference = {
  departments: DepartmentDto[]
  doctors: DoctorDto[]
  schedules: ScheduleDto[]
  department: (id: number | undefined) => DepartmentDto | undefined
  doctor: (id: number | undefined) => DoctorDto | undefined
  schedule: (doctorId: number | undefined) => ScheduleDto | undefined
  zone: (departmentId: number | undefined) => Zone
}

export function useReference() {
  const can = useCan()
  const { fmt } = useI18n()
  const departments = useQuery({ ...departmentsQuery(), enabled: can.readReference })
  const doctors = useQuery({ ...doctorsQuery(), enabled: can.readReference })
  const schedules = useQuery({ ...schedulesQuery(), enabled: can.readReference })
  const compare = fmt.compare

  const data = useMemo((): Reference | undefined => {
    if (!departments.data || !doctors.data || !schedules.data) return undefined
    const sortedDepartments = [...departments.data].sort((left, right) => compare(left.name, right.name))
    const sortedDoctors = [...doctors.data].sort((left, right) => compare(personName(left.name), personName(right.name)))
    const departmentById = new Map(sortedDepartments.map((department) => [department.id, department]))
    const doctorById = new Map(sortedDoctors.map((doctor) => [doctor.doctorId, doctor]))
    const scheduleByDoctor = new Map(schedules.data.map((schedule) => [schedule.doctorId, schedule]))
    const codes = departmentCodes(sortedDepartments)
    return {
      departments: sortedDepartments,
      doctors: sortedDoctors,
      schedules: schedules.data,
      department: (id) => (id === undefined ? undefined : departmentById.get(id)),
      doctor: (id) => (id === undefined ? undefined : doctorById.get(id)),
      schedule: (doctorId) => (doctorId === undefined ? undefined : scheduleByDoctor.get(doctorId)),
      zone: (departmentId) => ({
        code: departmentId === undefined ? '—' : (codes.get(departmentId) ?? '—'),
        hue: departmentHue(departmentId),
      }),
    }
  }, [departments.data, doctors.data, schedules.data, compare])

  const failed = departments.error ?? doctors.error ?? schedules.error
  return {
    data,
    error: failed,
    isPending: !data && !failed,
    isFetching: departments.isFetching || doctors.isFetching || schedules.isFetching,
    refetch: () => {
      void departments.refetch()
      void doctors.refetch()
      void schedules.refetch()
    },
  }
}
