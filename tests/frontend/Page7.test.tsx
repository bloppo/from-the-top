import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page7 from '../../src/Page7'
import { shuffledDeck } from '../../src/blackjack'

jest.mock('../../src/blackjack', () => ({ shuffledDeck: jest.fn() }))

beforeEach(() => {
  jest.useFakeTimers()
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'] as const
  const suits = ['♠', '♥', '♣', '♦'] as const
  jest.mocked(shuffledDeck).mockReturnValue(suits.flatMap(suit => ranks.map(rank => ({ rank, suit }))))
})
afterEach(() => { jest.useRealTimers() })

const button = (name: string) => screen.getByRole('button', { name })

it('hints and moves an ace to its foundation, with undo and double-click', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page7 />)
  expect(screen.getAllByRole('group', { name: /^Column/ })).toHaveLength(7)
  await user.click(button('Hint'))
  expect(screen.getByRole('status')).toHaveTextContent('Move the A of spades')
  expect(button('A of spades, column 1')).toHaveAttribute('aria-pressed', 'true')
  await user.click(button('spades foundation, empty'))
  expect(button('Empty column 1')).toBeVisible()
  expect(screen.getByText('Foundation 1/52')).toBeVisible()
  await user.click(button('Undo'))
  await user.dblClick(button('A of spades, column 1'))
  expect(button('spades foundation, A of spades')).toBeVisible()
  expect(screen.getByText('Moves 1')).toBeVisible()
})

it('draws from stock, tracks time, and resets on a new deal', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  const { unmount } = render(<Page7 />)
  expect(button('Undo')).toBeDisabled()
  await user.click(button('Draw card'))
  expect(button('Waste, 3 of clubs')).toBeVisible()
  act(() => { jest.advanceTimersByTime(3000) })
  expect(screen.getByText('00:03')).toBeVisible()
  await user.click(button('New game'))
  expect(screen.getByText('00:00')).toBeVisible()
  expect(screen.getByText('Moves 0')).toBeVisible()
  expect(screen.queryByRole('button', { name: /Waste,/ })).toBeNull()
  await user.click(button('Draw card'))
  unmount()
  expect(jest.getTimerCount()).toBe(0)
})
