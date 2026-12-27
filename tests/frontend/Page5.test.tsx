import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page5 from '../../src/Page5'

jest.mock('../../src/blackjack', () => ({
  ...jest.requireActual('../../src/blackjack'),
  shuffledDeck: () => ['6', '9', '5', '7', 'K', 'Q'].map(rank => ({ rank, suit: '♠' })),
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
