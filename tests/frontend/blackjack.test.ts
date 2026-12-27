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
  const hand = play(play(deal('7', 'A', 'K', '6', '4'), { type: 'decline' }), { type: 'stand' })
  const result = play(hand, { type: 'dealer' })
  expect(result).toMatchObject({ balance: 1000, pushes: 1, phase: 'complete' })
  expect(play(result, { type: 'dealer' })).toBe(result)
})

it('doubles the stake, draws exactly once and pays even money after dealer bust', () => {
  const hand = play(deal('6', '9', '5', '7', 'K', 'Q'), { type: 'double' })
  expect(hand).toMatchObject({ phase: 'dealer', balance: 900, hands: [{ wager: 100 }] })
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

it('offers insurance before revealing either natural and settles it only once', () => {
  const offer = deal('8', 'A', 'J', 'Q')
  expect(offer.phase).toBe('insurance')
  expect(play(offer, { type: 'hit' })).toBe(offer)
  const insured = play(offer, { type: 'insure' })
  expect(insured).toMatchObject({ balance: 1000, losses: 1, insuranceProfit: 50 })
  expect(play(insured, { type: 'insure' })).toBe(insured)
  expect(play(offer, { type: 'decline' })).toMatchObject({ balance: 950, losses: 1 })
  expect(play(deal('A', 'A', 'K', 'J'), { type: 'insure' })).toMatchObject({ balance: 1050, pushes: 1 })
  expect(play(deal('A', 'A', 'K', '9'), { type: 'insure' })).toMatchObject({ balance: 1050, wins: 1 })
})

it('deducts half a five-chip wager and continues when the dealer misses', () => {
  const offer = play({ ...initialGame, bet: 5 }, { type: 'deal', deck: cards('8', 'A', '7', '8') })
  const hand = play(offer, { type: 'insure' })
  expect(hand).toMatchObject({ phase: 'player', balance: 992.5, insuranceProfit: -2.5 })
  expect(play(hand, { type: 'insure' })).toBe(hand)
  const result = play(play(hand, { type: 'stand' }), { type: 'dealer' })
  expect(result.balance).toBe(992.5)
  expect(play(result, { type: 'deal', deck: cards('9', 'K', '8', '7') }).insuranceProfit).toBe(0)
})

it('requires available chips for splitting and insurance', () => {
  const small = { ...initialGame, balance: 50 }
  const offer = play(small, { type: 'deal', deck: cards('8', 'A', '8', '7') })
  expect(play(offer, { type: 'insure' })).toBe(offer)
  const hand = play(offer, { type: 'decline' })
  expect(play(hand, { type: 'split' })).toBe(hand)
  const mixed = deal('K', '5', 'Q', '6')
  expect(play(mixed, { type: 'split' })).toBe(mixed)
})

it('doubles a split hand and settles a win and a loss against one dealer', () => {
  const split = play(deal('8', 'K', '8', '8', '3', '9', 'Q'), { type: 'split' })
  expect(split).toMatchObject({ active: 0, balance: 900 })
  const second = play(split, { type: 'double' })
  expect(second).toMatchObject({ active: 1, balance: 850, hands: [{ wager: 100 }, { wager: 50 }] })
  const result = play(play(second, { type: 'stand' }), { type: 'dealer' })
  expect(result).toMatchObject({ balance: 1050, wins: 1, losses: 1, pushes: 0 })
  expect(play(result, { type: 'dealer' })).toBe(result)
})

it('prevents resplitting and skips the dealer draw when both hands bust', () => {
  const split = play(deal('9', '6', '9', '8', '9', '7', 'Q', 'J'), { type: 'split' })
  expect(play(split, { type: 'split' })).toBe(split)
  const second = play(split, { type: 'hit' })
  expect(second.active).toBe(1)
  expect(play(second, { type: 'hit' })).toMatchObject({ phase: 'complete', losses: 2, balance: 900 })
})

it('deals one card per split ace, pays even money on 21 and pushes the other hand', () => {
  const split = play(deal('A', 'K', 'A', '8', 'Q', '7'), { type: 'split' })
  expect(split.phase).toBe('dealer')
  expect(play(split, { type: 'hit' })).toBe(split)
  expect(play(split, { type: 'dealer' })).toMatchObject({ balance: 1050, wins: 1, pushes: 1 })
})
