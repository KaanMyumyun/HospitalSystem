import type { UserRole } from '../api/client'
import { useSession } from './session'

export type Capabilities = {
  readReference: boolean
  readAppointments: boolean
  readPatients: boolean
  readHistory: boolean
  book: boolean
  markVisits: boolean
  editPatients: boolean
  readMine: boolean
  readUsers: boolean
  readAudit: boolean
  manage: boolean
  changePassword: boolean
}

export function capabilitiesOf(role: UserRole | null | undefined): Capabilities {
  const desk = role === 'FrontDesk'
  const demoDesk = role === 'DemoFrontDesk'
  const admin = role === 'Admin'
  const demoAdmin = role === 'DemoAdmin'
  const doctor = role === 'Doctor'
  return {
    readReference: desk || demoDesk || admin || demoAdmin,
    readAppointments: desk || demoDesk,
    readPatients: desk || demoDesk,
    readHistory: desk,
    book: desk,
    markVisits: desk || doctor,
    editPatients: desk,
    readMine: doctor,
    readUsers: admin,
    readAudit: admin,
    manage: admin,
    changePassword: desk || admin || doctor,
  }
}

export function useCan() {
  return capabilitiesOf(useSession()?.role)
}
