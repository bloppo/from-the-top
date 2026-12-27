import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { shuffledDeck } from '../../src/blackjack'
import Page5 from '../../src/Page5'

jest.mock('../../src/blackjack', () => ({
  ...jest.requireActual('../../src/blackjack'),
  shuffledDeck: jest.fn(() => ['6', '9', '5', '7', 'K', 'Q'].map(rank => ({ rank, suit: '♠' }))),
}))

beforeEach(() => { jest.useFakeTimers() })
afterEach(() => { jest.useRealTimers() })

it('bets, conceals the dealer card, doubles and settles the round', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page5 />)
  const button = (name: string) => screen.getByRole('button', { name })
  await user.click(button('Clear'))
  expect(button('Deal $0')).toBeDisabled()
  await user.click(button('Add $25'))
  await user.click(button('Deal $25'))
  expect(screen.getByRole('img', { name: 'Face-down card' })).toBeVisible()
  expect(screen.queryByLabelText('7 of spades')).toBeNull()
  await user.click(button('Double down'))
  expect(button('Hit')).toBeDisabled()
  expect(screen.getByLabelText('7 of spades')).toBeVisible()
  act(() => { jest.advanceTimersByTime(650) })
  expect(screen.getByLabelText('Q of spades')).toBeVisible()
  act(() => { jest.advanceTimersByTime(650) })
  expect(screen.getByRole('status')).toHaveTextContent('Dealer busts')
  expect(screen.getByText('$1,050')).toBeVisible()
  expect(button('Deal $25')).toBeEnabled()
})

it('automatically stands on 21 and pays even money for three cards', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page5 />)
  await user.click(screen.getByRole('button', { name: 'Deal $50' }))
  await user.click(screen.getByRole('button', { name: 'Hit' }))
  expect(screen.getByRole('status')).toHaveTextContent('Dealer’s turn')
  act(() => { jest.advanceTimersByTime(650) })
  act(() => { jest.advanceTimersByTime(650) })
  expect(screen.getByText('$1,050')).toBeVisible()
})

it('cancels a pending dealer turn on reset', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  render(<Page5 />)
  for (const name of ['Deal $50', 'Stand', 'New game']) {
    await user.click(screen.getByRole('button', { name }))
  }
  act(() => { jest.advanceTimersByTime(2000) })
  expect(screen.getByText('$1,000')).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent('Choose your bet')
})

it('keeps the hole card hidden during insurance and advances between split hands', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  jest.mocked(shuffledDeck).mockReturnValueOnce([
    { rank: '8', suit: '♣' }, { rank: 'A', suit: '♥' },
    { rank: '8', suit: '♦' }, { rank: '7', suit: '♠' },
    { rank: '3', suit: '♣' }, { rank: '9', suit: '♦' }, { rank: 'Q', suit: '♣' },
  ])
  render(<Page5 />)
  const click = (name: string) => user.click(screen.getByRole('button', { name }))
  await click('Deal $50')
  expect(screen.getByLabelText('Face-down card')).toBeVisible()
  expect(screen.queryByText('Hit')).toBeNull()
  await click('Insurance $25')
  expect(screen.getByText('Insurance lost $25')).toBeVisible()
  await click('Split')
  expect(screen.getByLabelText('Hand 1').parentElement).toHaveAttribute('aria-current', 'true')
  expect(screen.getByText('$875')).toBeVisible()
  await click('Double down')
  expect(screen.getByLabelText('Hand 2').parentElement).toHaveAttribute('aria-current', 'true')
  expect(screen.getByLabelText('Face-down card')).toBeVisible()
  await click('Stand')
  act(() => { jest.advanceTimersByTime(650) })
  expect(screen.getByText('$1,025')).toBeVisible()
  expect(screen.getByText('$100 · You win!')).toBeVisible()
  expect(screen.getByText('$50 · Dealer wins')).toBeVisible()
})

it('reveals a dealer blackjack after declining insurance', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  jest.mocked(shuffledDeck).mockReturnValueOnce([
    { rank: '6', suit: '♣' }, { rank: 'A', suit: '♥' },
    { rank: '8', suit: '♦' }, { rank: 'K', suit: '♠' },
  ])
  render(<Page5 />)
  await user.click(screen.getByText('Deal $50'))
  await user.click(screen.getByText('Decline'))
  expect(screen.getByLabelText('K of spades')).toBeVisible()
  expect(screen.getByText('Dealer blackjack')).toBeVisible()
})
