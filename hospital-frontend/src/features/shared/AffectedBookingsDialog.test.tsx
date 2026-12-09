import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AffectedBookingsError, type AffectedAppointmentDto, type CancelAffected } from '../../api/client'
import { withStrandingCheck } from '../../data/stranding'
import { AffectedBookingsDialog } from './AffectedBookingsDialog'

const bookings: AffectedAppointmentDto[] = Array.from({ length: 6 }, (_, index) => ({
  appointmentId: index + 1,
  appointmentTime: `2026-11-${String(17 + index).padStart(2, '0')}T09:00:00Z`,
  doctorName: 'Maria Ivanova',
  patientInitials: `P${index + 1}.`,
})) as AffectedAppointmentDto[]

function strandingAction() {
  return vi.fn(async (cancel?: CancelAffected) => {
    if (!cancel) throw new AffectedBookingsError('Bookings would be stranded', 7, bookings)
    return 'saved'
  })
}

describe('AffectedBookingsDialog', () => {
  it('lists the bookings, keeps things by default and needs a reason before cancelling them', async () => {
    const user = userEvent.setup()
    const action = strandingAction()
    render(<AffectedBookingsDialog />)
    let outcome: Promise<string | null> = Promise.resolve(null)
    act(() => {
      outcome = withStrandingCheck(action, { title: 'Close Cardiology?', keepLabel: 'Keep it open' })
    })

    const dialog = await screen.findByRole('alertdialog', { name: 'Close Cardiology?' })
    expect(dialog).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Bookings that would be cancelled' })
    expect(list.querySelectorAll('li')).toHaveLength(6)
    expect(screen.getByText('and 2 more')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep it open' })))

    await user.click(screen.getByRole('button', { name: 'Cancel 7 bookings and save' }))
    expect(await screen.findByText('Choose a reason, or pick Other and write one.')).toBeTruthy()
    expect(action).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('radio', { name: 'Department is closing' }))
    await user.click(screen.getByRole('button', { name: 'Cancel 7 bookings and save' }))

    await expect(outcome).resolves.toBe('saved')
    expect(action).toHaveBeenLastCalledWith({ cancelAffectedAppointments: true, cancellationReason: 'Department is closing' })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('changes nothing when the user keeps things as they are', async () => {
    const user = userEvent.setup()
    const action = strandingAction()
    render(<AffectedBookingsDialog />)
    let outcome: Promise<string | null> = Promise.resolve('unset')
    act(() => {
      outcome = withStrandingCheck(action, { title: 'Change hours?', keepLabel: 'Keep the old hours' })
    })
    await user.click(await screen.findByRole('button', { name: 'Keep the old hours' }))
    await expect(outcome).resolves.toBeNull()
    expect(action).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })
})
