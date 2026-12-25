import { act, render, screen } from '@testing-library/react'
import Page4 from '../../src/Page4'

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
})
