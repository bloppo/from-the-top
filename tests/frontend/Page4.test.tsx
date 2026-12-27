import { act, render, screen } from '@testing-library/react'
import Page4 from '../../src/Page4'
import { authenticatedFetch, useAuth } from '../../src/auth'

jest.mock('../../src/auth', () => ({
  useAuth: jest.fn(),
  authenticatedFetch: jest.fn(),
}))

function setPermissions(...permissions: string[]) {
  jest.mocked(useAuth).mockReturnValue({
    authenticated: true, role: 'user', permissions, loading: false, storageError: null,
    login: jest.fn(), logout: jest.fn(), endSession: jest.fn(),
  })
}

beforeEach(() => {
  jest.mocked(authenticatedFetch).mockReset()
  setPermissions('page4:read')
})

describe('Page 4 users', () => {
  it('keeps the clock available without requesting restricted data', () => {
    render(<Page4 />)
    expect(screen.getByRole('time')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(authenticatedFetch).not.toHaveBeenCalled()
  })

  it('shows managed users and removes the table when access is revoked', async () => {
    setPermissions('page4:read', 'users:read')
    jest.mocked(authenticatedFetch).mockResolvedValue({
      ok: true, json: async () => [
        { username: 'alex', roles: ['admin', 'editor'], disabled: false },
        { username: 'sam', roles: [], disabled: true },
      ],
    } as Response)
    const { rerender } = render(<Page4 />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading users')
    expect(await screen.findByRole('row', { name: 'alex admin, editor Active' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'sam Unassigned Inactive' })).toBeInTheDocument()
    expect(authenticatedFetch).toHaveBeenCalledWith('/api/users/manage', { signal: expect.any(AbortSignal) })
    const signal = jest.mocked(authenticatedFetch).mock.calls[0][1]?.signal
    setPermissions('page4:read')
    rerender(<Page4 />)
    expect(signal?.aborted).toBe(true)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    setPermissions('page4:read', 'users:read')
    jest.mocked(authenticatedFetch).mockResolvedValue({ ok: true, json: async () => [] } as Response)
    render(<Page4 />)
    expect(await screen.findByText('No users found.')).toBeInTheDocument()
  })

  it('reports a failed request', async () => {
    setPermissions('page4:read', 'users:read')
    jest.mocked(authenticatedFetch).mockResolvedValue({ ok: false } as Response)
    render(<Page4 />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load users.')
  })
})

describe('Page 4 local clock', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it.each([
    [0, '12:04:05 AM'],
    [9, '09:04:05 AM'],
    [12, '12:04:05 PM'],
    [21, '09:04:05 PM'],
  ] as const)('formats local hour %i', (hour, expected) => {
    jest.setSystemTime(new Date(2026, 11, 24, hour, 4, 5))
    render(<Page4 />)
    expect(screen.getByRole('time')).toHaveTextContent(expected)
  })

  it('updates every second across noon and clears the timer on unmount', () => {
    jest.setSystemTime(new Date(2026, 11, 24, 11, 59, 59))
    const timers = jest.getTimerCount()
    const { unmount } = render(<Page4 />)
    const clock = screen.getByRole('time')
    expect(clock).toHaveTextContent('11:59:59 AM')
    act(() => { jest.advanceTimersByTime(1000) })
    expect(clock).toHaveTextContent('12:00:00 PM')
    act(() => { jest.advanceTimersByTime(1000) })
    expect(clock).toHaveTextContent('12:00:01 PM')
    unmount()
    expect(jest.getTimerCount()).toBe(timers)
  })

  it('stops and restarts the clock', () => {
    jest.setSystemTime(new Date(2026, 11, 24, 11, 59, 59))
    render(<Page4 />)
    const clock = screen.getByRole('time')
    const toggle = screen.getByRole('button', { name: 'Stop clock' })

    act(() => { toggle.click() })
    expect(toggle).toHaveTextContent('Start clock')
    act(() => {
      jest.advanceTimersByTime(2000)
    })
    expect(clock).toHaveTextContent('11:59:59 AM')

    act(() => { screen.getByRole('button', { name: 'Start clock' }).click() })
    act(() => {
      jest.advanceTimersByTime(1000)
    })
    expect(clock).toHaveTextContent('12:00:02 PM')
  })

  function play(cell: number) {
    act(() => { screen.getByRole('button', { name: 'Cell ' + cell }).click() })
    act(() => { jest.advanceTimersByTime(300) })
  }

  it('takes the center after a corner opening and blocks a winning row', () => {
    render(<Page4 />)
    expect(screen.getByText('Your turn')).toBeInTheDocument()
    play(1)
    expect(screen.getByRole('button', { name: 'Cell 1, X' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cell 5, O' })).toBeInTheDocument()
    play(2)
    expect(screen.getByRole('button', { name: 'Cell 3, O' })).toBeInTheDocument()
  })

  it('prevents an opposite-corner fork by playing an edge', () => {
    render(<Page4 />)
    play(1)
    play(9)
    expect(screen.getByRole('button', { name: /^Cell [2468], O$/ })).toBeInTheDocument()
  })

  it('takes an immediate diagonal win', () => {
    render(<Page4 />)
    play(1)
    play(2)
    play(4)
    expect(screen.getByRole('button', { name: 'Cell 7, O' })).toBeInTheDocument()
    expect(screen.getByText('Computer wins!')).toBeInTheDocument()
  })

  it('draws against perfect play', () => {
    render(<Page4 />)
    for (const cell of [1, 2, 7, 6, 9]) play(cell)
    expect(screen.getByText('Draw game')).toBeInTheDocument()
  })

  it('resets the tic-tac-toe board', () => {
    render(<Page4 />)
    act(() => {
      screen.getByRole('button', { name: 'Cell 1' }).click()
    })
    expect(screen.getByRole('button', { name: 'Cell 1, X' })).toBeInTheDocument()

    act(() => {
      screen.getByRole('button', { name: 'Reset' }).click()
    })
    expect(screen.getByRole('button', { name: 'Cell 1' })).toBeInTheDocument()
    expect(screen.getByText('Your turn')).toBeInTheDocument()
  })
})
