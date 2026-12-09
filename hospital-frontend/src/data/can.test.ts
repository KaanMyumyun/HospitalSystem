import { describe, expect, it } from 'vitest'
import { capabilitiesOf } from './can'

describe('capabilitiesOf', () => {
  it('lets the front desk book and read history, and a demo front desk only read', () => {
    expect(capabilitiesOf('FrontDesk')).toMatchObject({ book: true, readHistory: true, readAppointments: true })
    expect(capabilitiesOf('DemoFrontDesk')).toMatchObject({
      book: false,
      readHistory: false,
      readAppointments: true,
      readPatients: true,
      changePassword: false,
    })
  })

  it('keeps doctors away from reference data and admins away from bookings', () => {
    expect(capabilitiesOf('Doctor')).toMatchObject({ readReference: false, readMine: true, markVisits: true })
    expect(capabilitiesOf('Admin')).toMatchObject({ readAppointments: false, readPatients: false, manage: true })
  })

  it('lets a demo admin read reference data but not users or the audit log', () => {
    expect(capabilitiesOf('DemoAdmin')).toMatchObject({ readReference: true, readUsers: false, readAudit: false, manage: false })
  })

  it('gives a pending or missing role nothing', () => {
    expect(Object.values(capabilitiesOf('Pending')).some(Boolean)).toBe(false)
    expect(Object.values(capabilitiesOf(null)).some(Boolean)).toBe(false)
  })
})
