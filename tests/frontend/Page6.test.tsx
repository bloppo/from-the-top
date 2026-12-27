import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page6 from '../../src/Page6'
import { newGame } from '../../src/checkers'
import type { Board } from '../../src/checkers'

jest.mock('../../src/checkers', () => {
  const engine = jest.requireActual('../../src/checkers')
  return { ...engine, newGame: jest.fn(engine.newGame) }
})

beforeEach(() => { jest.useFakeTimers() })
afterEach(() => { jest.useRealTimers() })

const button = (name: string) => screen.getByRole('button', { name })

it('shows legal destinations and blocks the player until the computer replies', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page6 />)
  expect(button('Medium')).toHaveAttribute('aria-pressed', 'true')
  expect(button('b2, red piece')).toHaveAttribute('data-source', 'false')
  await user.click(button('c3, red piece'))
  expect(button('b4, empty, move here')).toBeEnabled()
  await user.click(button('d4, empty, move here'))
  expect(screen.getByRole('status')).toHaveTextContent('Computer thinking')
  expect(button('d4, red piece')).toBeDisabled()
  act(() => { jest.advanceTimersByTime(550) })
  expect(screen.getByRole('status')).toHaveTextContent('Your turn')
  expect(screen.getByText(/^[a-h]6 → [a-h]5$/)).toBeVisible()
})

it('switches selection, explains blocked pieces and deselects on a second click', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page6 />)
  const first = button('c3, red piece')
  const second = button('g3, red piece')
  await user.click(first)
  expect(button('b4, empty, move here')).toBeEnabled()
  await user.click(button('b2, red piece'))
  expect(screen.getByRole('status')).toHaveTextContent('That piece is blocked')
  expect(first).toHaveAttribute('aria-pressed', 'true')
  await user.click(second)
  expect(first).toHaveAttribute('aria-pressed', 'false')
  expect(second).toHaveAttribute('aria-pressed', 'true')
  expect(button('b4, empty')).toBeDisabled()
  expect(button('h4, empty, move here')).toBeEnabled()
  expect(screen.getByRole('status')).not.toHaveTextContent('blocked')
  await user.click(second)
  expect(second).toHaveAttribute('aria-pressed', 'false')
  expect(button('h4, empty')).toBeDisabled()
})

it('allows switching between captures until a jump sequence starts', async () => {
  const board: Board = Array(64).fill(null)
  for (const i of [42, 46, 56]) board[i] = { side: 'red', king: false }
  for (const i of [35, 21, 37]) board[i] = { side: 'black', king: false }
  jest.mocked(newGame).mockReturnValueOnce({ board, turn: 'red', forced: null, history: [] })
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page6 />)
  await user.click(button('a1, red piece'))
  expect(screen.getByRole('status')).toHaveTextContent('Choose a piece that can jump')
  await user.click(button('g3, red piece'))
  await user.click(button('c3, red piece'))
  expect(button('c3, red piece')).toHaveAttribute('aria-pressed', 'true')
  await user.click(button('e5, empty, move here'))
  await user.click(button('g3, red piece'))
  expect(screen.getByRole('status')).toHaveTextContent('Finish the jump sequence')
  expect(button('e5, red piece')).toHaveAttribute('aria-pressed', 'true')
  await user.click(button('g7, empty, move here'))
  expect(screen.getByRole('status')).toHaveTextContent('Computer thinking')
})

it('cancels a pending computer move on reset and preserves the difficulty', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page6 />)
  await user.click(button('Hard'))
  await user.click(button('a3, red piece'))
  await user.click(button('b4, empty, move here'))
  await user.click(button('New game'))
  act(() => { jest.advanceTimersByTime(1000) })
  expect(button('Hard')).toHaveAttribute('aria-pressed', 'true')
  expect(button('a3, red piece')).toBeEnabled()
  expect(screen.getAllByText('12 left')).toHaveLength(2)
  expect(screen.getByText('—')).toBeVisible()
})
