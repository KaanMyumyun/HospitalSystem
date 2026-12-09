import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-aria-components'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppointmentDto, DepartmentDto, DoctorDto, ScheduleDto } from '../../api/client'
import type { Reference } from '../../data/reference'
import { AppointmentDetails } from './AppointmentDetails'

const mocks = vi.hoisted(() => ({
  mark: vi.fn(),
  role: 'FrontDesk' as 'FrontDesk' | 'DemoFrontDesk',
}))

vi.mock('../../data/can', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/can')>()
  return { ...actual, useCan: () => actual.capabilitiesOf(mocks.role) }
})

vi.mock('../../data/session', () => ({
  useSession: () => ({ demo: mocks.role === 'DemoFrontDesk' }),
}))

vi.mock('../../data/mutations', () => ({
  useMark: () => ({ mutateAsync: mocks.mark, isPending: false, variables: undefined }),
  useCancelBooking: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('../../data/appointments', () => ({
  useHistory: () => ({
    isPending: false,
    error: null,
    data: [{ action: 'CreateAppointment', actor: 'desk.anna', createdAt: '2026-11-10T08:00:00Z', details: null }],
  }),
}))

const department = { id: 3, name: 'Cardiology', isActive: true } as DepartmentDto
const doctor = { doctorId: 7, userId: 12, name: 'maria.ivanova', departmentId: 3, isActive: true } as DoctorDto
const schedule = { doctorId: 7, slotDurationMin: 30 } as ScheduleDto
const reference: Reference = {
  departments: [department],
  doctors: [doctor],
  schedules: [schedule],
  department: (id) => (id === 3 ? department : undefined),
  doctor: (id) => (id === 7 ? doctor : undefined),
  schedule: (id) => (id === 7 ? schedule : undefined),
  zone: () => ({ code: 'CAR', hue: 1 }),
}

const appointment = {
  appointmentId: 31,
  doctorId: 7,
  doctorName: 'maria.ivanova',
  patientId: 5,
  patientName: 'Ivan Petrov',
  patientPhoneNumber: '0888123456',
  appointmentTime: '2026-11-17T10:00:00Z',
  status: 'Scheduled',
  cancellationReason: null,
} as AppointmentDto

const before = Date.parse('2026-11-16T09:40:00Z')
const during = Date.parse('2026-11-17T10:10:00Z')

function renderDetails(now: number) {
  const onMove = vi.fn()
  render(
    <RouterProvider navigate={() => {}} useHref={(to) => `/#/patients/${(to as { params: { patientId: string } }).params.patientId}`}>
      <AppointmentDetails appointment={appointment} reference={reference} now={now} onMove={onMove} />
    </RouterProvider>,
  )
  return { onMove }
}

describe('AppointmentDetails', () => {
  beforeEach(() => {
    mocks.mark.mockReset()
    mocks.role = 'FrontDesk'
  })

  it('offers Move up front and keeps Cancel booking apart, for a visit still to come', async () => {
    const user = userEvent.setup()
    const { onMove } = renderDetails(before)

    expect(screen.getByRole('heading', { name: 'Ivan Petrov' })).toBeTruthy()
    expect(screen.getByText('10:00–10:30')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Open patient record/ }).getAttribute('href')).toBe('/#/patients/5')
    expect(screen.getByRole('link', { name: '0888 123 456' }).getAttribute('href')).toBe('tel:0888123456')
    expect(screen.queryByRole('button', { name: 'Seen' })).toBeNull()

    const move = screen.getByRole('button', { name: 'Move' })
    const cancel = screen.getByRole('button', { name: 'Cancel booking' })
    expect(move.parentElement).not.toBe(cancel.parentElement)
    expect(within(screen.getByRole('region', { name: 'Booking history' })).getByRole('listitem')).toBeTruthy()

    await user.click(move)
    expect(onMove).toHaveBeenCalledWith(appointment)
    await user.click(cancel)
    expect(screen.getByRole('alertdialog', { name: "Cancel Ivan Petrov's booking?" })).toBeTruthy()
  })

  it('asks whether the patient came once the visit has started, and marks it in one press', async () => {
    const user = userEvent.setup()
    mocks.mark.mockResolvedValue(undefined)
    renderDetails(during)

    expect(screen.getByText('Did the patient come?')).toBeTruthy()
    const seen = screen.getByRole('button', { name: 'Seen' })
    expect(seen.getAttribute('data-variant')).toBe('primary')
    expect(screen.queryByRole('button', { name: 'Move' })).toBeNull()

    await user.click(seen)
    expect(mocks.mark).toHaveBeenCalledWith({ appointment, status: 'Completed' })
  })

  it('shows a demo account every action, locked, with the reason one press away', async () => {
    const user = userEvent.setup()
    mocks.role = 'DemoFrontDesk'
    renderDetails(before)

    const move = screen.getByRole('button', { name: 'Move' })
    expect(move.getAttribute('data-locked')).toBe('')
    expect(screen.getByRole('button', { name: 'Cancel booking' }).getAttribute('data-locked')).toBe('')
    expect(screen.queryByRole('region', { name: 'Booking history' })).toBeNull()
    expect(screen.getByText('Booking history is hidden for demo accounts.')).toBeTruthy()

    await user.click(move)
    expect(await screen.findByRole('dialog', { name: 'Move is locked' })).toBeTruthy()
  })

  it('locks marking for a demo account too', () => {
    mocks.role = 'DemoFrontDesk'
    renderDetails(during)
    expect(screen.getByRole('button', { name: 'Seen' }).getAttribute('data-locked')).toBe('')
    expect(screen.getByRole('button', { name: 'No-show' }).getAttribute('data-locked')).toBe('')
    expect(mocks.mark).not.toHaveBeenCalled()
  })
})
