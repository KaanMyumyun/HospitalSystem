import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CancelDialog } from './CancelDialog'

const mutateAsync = vi.fn()

vi.mock('../../data/mutations', () => ({
  useCancelBooking: () => ({ mutateAsync, isPending: false }),
}))

const appointment = {
  appointmentId: 31,
  doctorId: 7,
  patientId: 5,
  patientName: 'Ivan Petrov',
  appointmentTime: '2026-11-17T10:00:00Z',
}

describe('CancelDialog', () => {
  beforeEach(() => {
    mutateAsync.mockReset()
  })

  it('keeps the booking by default and asks for a reason first', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<CancelDialog appointment={appointment} doctorName="Maria Ivanova" isOpen onOpenChange={onOpenChange} />)

    expect(screen.getByRole('alertdialog', { name: "Cancel Ivan Petrov's booking?" })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep booking' })))

    await user.click(screen.getByRole('button', { name: 'Cancel booking' }))
    expect(await screen.findByText('Choose a reason, or pick Other and write one.')).toBeTruthy()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('cancels with a written reason under Other', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mutateAsync.mockResolvedValue(undefined)
    render(<CancelDialog appointment={appointment} doctorName="Maria Ivanova" isOpen onOpenChange={onOpenChange} />)

    await user.click(screen.getByRole('radio', { name: 'Other' }))
    await user.type(screen.getByRole('textbox', { name: /Reason/ }), 'Clinic flooded')
    await user.click(screen.getByRole('button', { name: 'Cancel booking' }))

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ appointment, reason: 'Clinic flooded' }))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('shows what the server said when cancelling fails, and stays open', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mutateAsync.mockRejectedValue(new Error('Past appointments cannot be cancelled'))
    render(<CancelDialog appointment={appointment} doctorName="Maria Ivanova" isOpen onOpenChange={onOpenChange} />)

    await user.click(screen.getByRole('radio', { name: 'Patient is unwell' }))
    await user.click(screen.getByRole('button', { name: 'Cancel booking' }))

    expect(await screen.findByText('Past appointments cannot be cancelled')).toBeTruthy()
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })
})
