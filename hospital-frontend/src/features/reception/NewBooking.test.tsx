import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, PossiblePatientMatchError, type DepartmentDto, type DoctorDto } from '../../api/client'
import { capabilitiesOf } from '../../data/can'
import type { Reference } from '../../data/reference'
import { I18nRoot } from '../../i18n/I18nRoot'
import { NewBooking } from './NewBooking'

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  role: 'FrontDesk' as 'FrontDesk' | 'DemoFrontDesk',
  week: [] as unknown[],
  ivan: { patientId: 5, name: 'Ivan Petrov', dateOfBirth: '1980-04-02', phoneNumber: '0888123456' },
}))

vi.mock('../../data/mutations', () => ({ useBook: () => ({ mutateAsync: mocks.mutateAsync }) }))

vi.mock('../../data/can', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/can')>()
  return { ...actual, useCan: () => actual.capabilitiesOf(mocks.role) }
})

vi.mock('../../data/patients', () => ({
  usePatient: (id?: number) => ({ data: id === mocks.ivan.patientId ? mocks.ivan : undefined, isPending: false }),
  usePatientLookup: (term: string) => ({ data: term.trim().length >= 2 ? { items: [mocks.ivan] } : undefined, isFetching: false }),
}))

vi.mock('../../ui/LeaveGuard', () => ({ LeaveGuard: () => null }))

vi.mock('../../data/appointments', () => ({
  weekQuery: (doctorId: number, monday: string) => ({ queryKey: ['appointments', doctorId, 'week', monday], queryFn: async () => mocks.week }),
  windowQuery: () => ({ queryKey: ['window'], queryFn: async () => [] }),
}))

const department = { id: 3, name: 'Cardiology', isActive: true } as DepartmentDto
const doctor = { doctorId: 7, userId: 12, name: 'maria.ivanova', departmentId: 3, isActive: true } as DoctorDto
const reference: Reference = {
  departments: [department],
  doctors: [doctor],
  schedules: [],
  department: (id) => (id === 3 ? department : undefined),
  doctor: (id) => (id === 7 ? doctor : undefined),
  schedule: () => undefined,
  zone: () => ({ code: 'CAR', hue: 1 }),
}

function renderBooking(props: Partial<Parameters<typeof NewBooking>[0]> = {}) {
  const handlers = { onPickSlot: vi.fn(), onPending: vi.fn(), onBooked: vi.fn() }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <I18nRoot>
        <NewBooking
          reference={reference}
          now={Date.parse('2026-11-16T09:40:00Z')}
          today="2026-11-16"
          book="2026-11-17T10:00"
          slotDoctorId={7}
          {...handlers}
          {...props}
        />
      </I18nRoot>
    </QueryClientProvider>,
  )
  return handlers
}

async function pickIvan(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('combobox', { name: 'Patient' }), 'Ivan')
  await user.click(await screen.findByRole('option', { name: /Ivan Petrov/ }))
}

describe('NewBooking', () => {
  beforeEach(() => {
    mocks.mutateAsync.mockReset()
    mocks.role = 'FrontDesk'
    mocks.week = []
  })

  it('orders the steps by where the booking started', () => {
    const order = () =>
      within(screen.getByRole('list', { name: 'Booking steps' }))
        .getAllByRole('listitem')
        .map((step) => `${step.querySelector('h3')?.textContent ?? ''}:${step.getAttribute('data-state') ?? ''}`)

    renderBooking()
    expect(order()).toEqual(['When:done', 'Patient:current', 'Confirm:upcoming'])
    cleanup()

    renderBooking({ book: 'new', slotDoctorId: undefined })
    expect(order()).toEqual(['When:current', 'Patient:upcoming', 'Confirm:upcoming'])
    cleanup()

    renderBooking({ book: 'new', slotDoctorId: undefined, initialPatientId: mocks.ivan.patientId })
    expect(order()).toEqual(['Patient:done', 'When:current', 'Confirm:upcoming'])
  })

  it('closes the patient list on Escape and keeps what was typed', async () => {
    const user = userEvent.setup()
    renderBooking()
    const patient = screen.getByRole<HTMLInputElement>('combobox', { name: 'Patient' })
    await user.type(patient, 'Ivan')
    await screen.findByRole('option', { name: /Ivan Petrov/ })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    expect(patient.value).toBe('Ivan')

    await user.type(patient, ' P')
    await screen.findByRole('option', { name: /Ivan Petrov/ })
    await user.click(screen.getByRole('button', { name: 'New patient', hidden: true }))
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Full name' }).value).toBe('Ivan P')
  })

  it('books a patient on file into the slot it was started from', async () => {
    const user = userEvent.setup()
    mocks.mutateAsync.mockResolvedValue(undefined)
    mocks.week = [{ appointmentId: 99, doctorId: 7, patientName: 'Ivan Petrov', appointmentTime: '2026-11-17T10:00:00Z', status: 'Scheduled' }]
    const { onPending, onBooked } = renderBooking()

    expect(screen.getByText(/17 Nov, 10:00/)).toBeTruthy()
    await pickIvan(user)
    await user.click(screen.getByRole('button', { name: 'Book 10:00' }))

    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(99, 7, '2026-11-16'))
    expect(mocks.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ doctorId: 7, patientId: 5, patientName: 'Ivan Petrov', phoneNumber: '0888123456' }))
    expect(onPending).toHaveBeenCalledWith({ slotKey: '2026-11-17T10:00', doctorId: 7, patientName: 'Ivan Petrov' })
  })

  it('asks which patient is meant when a new patient partly matches one on file', async () => {
    const user = userEvent.setup()
    mocks.mutateAsync
      .mockRejectedValueOnce(
        new PossiblePatientMatchError('These details partly match a patient on file.', [
          { patientId: 8, name: 'Ivan Petrov', dateOfBirth: '1980-04-02', phoneNumber: '0888123457' },
        ]),
      )
      .mockResolvedValueOnce(undefined)
    mocks.week = [{ appointmentId: 100, doctorId: 7, patientName: 'Ivan Petrov', appointmentTime: '2026-11-17T10:00:00Z', status: 'Scheduled' }]
    const { onBooked } = renderBooking()

    await user.click(screen.getByRole('button', { name: 'New patient' }))
    await user.type(screen.getByRole('textbox', { name: /Full name/ }), 'Ivan Petrov')
    await user.click(screen.getAllByRole('spinbutton')[0]!)
    await user.keyboard('02041980')
    await user.type(screen.getByRole('textbox', { name: /Phone/ }), '0888 123 457')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByRole('button', { name: 'Book 10:00' }))

    expect(await screen.findByText('Someone on file has very similar details. Book for them, or register a new patient.')).toBeTruthy()
    const match = screen.getByRole('button', { name: 'Use this patient' }).closest('li')!
    expect(within(match).getByText('Ivan Petrov')).toBeTruthy()
    await user.click(within(match).getByRole('button', { name: 'Use this patient' }))

    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(100, 7, '2026-11-16'))
    expect(mocks.mutateAsync).toHaveBeenLastCalledWith(expect.objectContaining({ patientId: 8, dateOfBirth: '1980-04-02' }))
  })

  it('shows a refusal from the server next to the button and clears the pending slot', async () => {
    const user = userEvent.setup()
    mocks.mutateAsync.mockRejectedValue(new ApiError('Doctor is not available for booking', 400))
    const { onPending, onBooked } = renderBooking()

    await pickIvan(user)
    await user.click(screen.getByRole('button', { name: 'Book 10:00' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Doctor is not available for booking')
    expect(onPending).toHaveBeenLastCalledWith(null)
    expect(onBooked).not.toHaveBeenCalled()
  })

  it('keeps the book button visible but locked for a demo account, and explains why', async () => {
    const user = userEvent.setup()
    mocks.role = 'DemoFrontDesk'
    expect(capabilitiesOf('DemoFrontDesk').book).toBe(false)
    renderBooking()

    await pickIvan(user)
    const locked = screen.getByRole('button', { name: 'Book 10:00' })
    expect(locked.getAttribute('data-locked')).toBe('')
    await user.click(locked)

    expect(await screen.findByRole('dialog', { name: 'Book 10:00 is locked' })).toBeTruthy()
    expect(mocks.mutateAsync).not.toHaveBeenCalled()
  })
})
