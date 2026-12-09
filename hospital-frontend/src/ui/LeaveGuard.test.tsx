import { createHashHistory, createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { I18nRoot } from '../i18n/I18nRoot'
import { LeaveGuard } from './LeaveGuard'

type GuardProps = Parameters<typeof LeaveGuard>[0]

async function setup(props: GuardProps, history = createMemoryHistory({ initialEntries: ['/form'] })) {
  const root = createRootRoute({ component: Outlet })
  const form = createRoute({
    getParentRoute: () => root,
    path: '/form',
    component: () => (
      <>
        <p>Form page</p>
        <LeaveGuard {...props} />
      </>
    ),
  })
  const other = createRoute({ getParentRoute: () => root, path: '/other', component: () => <p>Other page</p> })
  const router = createRouter({
    routeTree: root.addChildren([form, other]),
    history,
  })
  render(
    <I18nRoot>
      <RouterProvider router={router} />
    </I18nRoot>,
  )
  if (router.state.location.pathname !== '/form') act(() => router.history.push('/form'))
  await screen.findByText('Form page')
  return router
}

describe('LeaveGuard', () => {
  it('lets you leave a clean form without asking', async () => {
    const router = await setup({ when: false })
    act(() => router.history.push('/other'))
    expect(await screen.findByText('Other page')).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('asks before leaving unsaved input, and Keep editing stays put', async () => {
    const router = await setup({ when: true })
    act(() => router.history.push('/other'))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Discard your changes?')
    await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(router.state.location.pathname).toBe('/form')
    expect(screen.getByText('Form page')).toBeTruthy()
  })

  it('leaves once you choose to discard', async () => {
    const router = await setup({ when: true })
    act(() => router.history.push('/other'))
    await screen.findByRole('alertdialog')
    await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(await screen.findByText('Other page')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/other')
  })

  it('uses its own wording when given', async () => {
    const router = await setup({ when: true, title: 'Leave before finishing?', actionLabel: 'Leave anyway', children: <p>Account is saved.</p> })
    act(() => router.history.push('/other'))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Leave before finishing?')
    expect(dialog.textContent).toContain('Account is saved.')
    expect(screen.getByRole('button', { name: 'Leave anyway' })).toBeTruthy()
  })

  it('lets through navigation the form says keeps it open', async () => {
    const router = await setup({ when: true, stays: (_current, next) => next.pathname === '/other' })
    act(() => router.history.push('/other'))
    expect(await screen.findByText('Other page')).toBeTruthy()
  })

  it('with historyOnly, stops Back but not the form’s own navigation', async () => {
    window.history.replaceState(null, '', '/#/other')
    const router = await setup({ when: true, historyOnly: true }, createHashHistory())
    act(() => window.history.back())
    await screen.findByRole('alertdialog')
    await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(router.state.location.pathname).toBe('/form')
    act(() => router.history.push('/other'))
    expect(await screen.findByText('Other page')).toBeTruthy()
  })
})
