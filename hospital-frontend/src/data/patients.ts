import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { loadPatient, loadPatients } from '../api/client'
import { budget } from './budget'
import { useCan } from './can'
import { keys } from './keys'

export function isLookupTerm(term: string) {
  const trimmed = term.trim()
  const digits = trimmed.replace(/\D/g, '').length
  const letters = trimmed.replace(/[^\p{L}]/gu, '').length
  return letters >= 2 || digits >= 3
}

export function usePatientList(q: string, page: number) {
  const can = useCan()
  return useQuery({
    queryKey: keys.patientList(q, page),
    queryFn: ({ signal }) => budget.run(() => loadPatients(q, page, signal), signal),
    enabled: can.readPatients,
    placeholderData: keepPreviousData,
  })
}

export function usePatientLookup(term: string, size = 8) {
  const can = useCan()
  const q = term.trim()
  return useQuery({
    queryKey: keys.patientLookup(q),
    queryFn: ({ signal }) => budget.run(() => loadPatients(q, 1, signal, size), signal),
    enabled: can.readPatients && isLookupTerm(q),
    staleTime: 60_000,
  })
}

export function patientQuery(patientId: number) {
  return {
    queryKey: keys.patient(patientId),
    queryFn: ({ signal }: { signal: AbortSignal }) => budget.run(() => loadPatient(patientId, signal), signal),
  }
}

export function usePatient(patientId: number | undefined) {
  const can = useCan()
  return useQuery({
    ...patientQuery(patientId ?? 0),
    enabled: patientId !== undefined && can.readPatients,
  })
}
