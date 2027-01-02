import { act, renderHook } from '@testing-library/react'
import { useAssemblyPlayback } from '../../src/sculpture-designer/useAssemblyPlayback'

it('pauses, changes speed, finishes, replays and cancels the timer',() => {
  jest.useFakeTimers()
  try {
    const {result,unmount} = renderHook(() => useAssemblyPlayback(3))
    act(() => result.current.toggle())
    act(() => {jest.advanceTimersByTime(2500)})
    expect(result.current.index).toBe(1)
    act(() => result.current.toggle())
    const progress = result.current.progress
    act(() => {jest.advanceTimersByTime(1000)})
    expect(result.current.progress).toBe(progress)
    act(() => {result.current.setSpeed(4);result.current.toggle()})
    act(() => {jest.advanceTimersByTime(1400)})
    expect(result.current.playing).toBe(false)
    expect(result.current.index).toBe(2)
    act(() => result.current.toggle())
    expect(result.current.index).toBe(0)
    unmount()
    expect(jest.getTimerCount()).toBe(0)
  } finally {jest.useRealTimers()}
})
