import { initialGame, play, shuffledDeck, total } from '../../src/blackjack'
import type { Card } from '../../src/blackjack'

const cards = (...ranks: Card['rank'][]): Card[] => ranks.map(rank => ({ rank, suit: '♠' }))
const deal = (...ranks: Card['rank'][]) => play(initialGame, { type: 'deal', deck: cards(...ranks) })

it('shuffles 52 distinct cards and counts soft and hard aces', () => {
  expect(new Set(shuffledDeck().map(card => card.rank + card.suit)).size).toBe(52)
  expect(total(cards('A', 'A', '9'))).toBe(21)
  expect(total(cards('A', 'A', '9', 'K'))).toBe(21)
  expect(total(cards('J', 'Q'))).toBe(20)
})

it('pays 3:2 for a natural, pushes matching naturals and settles dealer blackjack', () => {
  expect(deal('A', '8', 'J', '9')).toMatchObject({ balance: 1075, wins: 1 })
  expect(deal('A', 'K', 'Q', 'A')).toMatchObject({ balance: 1000, pushes: 1 })
  expect(deal('9', 'K', 'J', 'A')).toMatchObject({ balance: 950, losses: 1 })
})

it('stands on soft 17 and settles a tie once', () => {
  const hand = play(deal('7', 'A', 'K', '6', '4'), { type: 'stand' })
  const result = play(hand, { type: 'dealer' })
  expect(result).toMatchObject({ balance: 1000, pushes: 1, phase: 'complete' })
  expect(play(result, { type: 'dealer' })).toBe(result)
})

it('doubles the stake, draws exactly once and pays even money after dealer bust', () => {
  const hand = play(deal('6', '9', '5', '7', 'K', 'Q'), { type: 'double' })
  expect(hand).toMatchObject({ phase: 'dealer', balance: 900, stake: 100 })
  expect(play(hand, { type: 'hit' })).toBe(hand)
  const draw = play(hand, { type: 'dealer' })
  expect(draw.dealer).toHaveLength(3)
  expect(play(draw, { type: 'dealer' })).toMatchObject({ wins: 1, balance: 1100, bet: 50 })
})

it('blocks doubling after hitting and settles busts immediately', () => {
  const hit = play(deal('5', 'K', '7', '9', '4', '8'), { type: 'hit' })
  expect(play(hit, { type: 'double' })).toBe(hit)
  expect(play(hit, { type: 'hit' })).toMatchObject({ losses: 1, balance: 950, phase: 'complete' })
})

it('prevents overdrafts and zero bets and allows a fresh game after a loss', () => {
  const small = { ...initialGame, balance: 50 }
  expect(play(small, { type: 'chip', value: 5 })).toBe(small)
  const cleared = play(small, { type: 'clear' })
  const action = { type: 'deal' as const, deck: cards('8', 'K', '9', '7', 'Q') }
  expect(play(cleared, action)).toBe(cleared)
  const hand = play(small, action)
  expect(play(hand, { type: 'double' })).toBe(hand)
  const bust = play(hand, { type: 'hit' })
  expect(bust.balance).toBe(0)
  expect(play(bust, { type: 'reset' })).toEqual(initialGame)
})
