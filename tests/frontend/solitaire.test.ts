import { deal, draw, hint, legal, move, suits, won } from '../../src/solitaire'
import type { Card } from '../../src/blackjack'

const ace: Card = { rank: 'A', suit: '♥' }
const king: Card = { rank: 'K', suit: '♠' }
const queen: Card = { rank: 'Q', suit: '♦' }
const jack: Card = { rank: 'J', suit: '♣' }

it('deals seven columns, one exposed card each, and 24 cards in stock', () => {
  const game = deal()
  expect(game.columns.map(c => c.cards.length)).toEqual([1, 2, 3, 4, 5, 6, 7])
  expect(game.columns.every(c => c.hidden === c.cards.length - 1)).toBe(true)
  expect(game.stock).toHaveLength(24)
  const all = [...game.stock, ...game.columns.flatMap(c => c.cards)]
  expect(new Set(all.map(c => c.rank + c.suit)).size).toBe(52)
})

it('draws one at a time, recycling in the original order without mutation', () => {
  const game = { ...deal(), stock: [king, ace] }
  const first = draw(game)
  expect(first.waste).toEqual([ace])
  expect(draw(draw(first))).toEqual(game)
  expect(game.stock).toEqual([king, ace])
  const empty = { ...game, stock: [] }
  expect(draw(empty)).toBe(empty)
})

it('moves an alternating sequence, flips the next card and protects the previous state', () => {
  const game = deal()
  game.columns[0] = { cards: [ace, queen, jack], hidden: 1 }
  game.columns[1] = { cards: [king], hidden: 0 }
  const source = { pile: 0, index: 1 }
  expect(legal(game, { pile: 0, index: 0 }, '♥')).toBe(false)
  expect(move(game, source, '♦')).toBe(game)
  const next = move(game, source, 1)
  expect(next.columns[0]).toEqual({ cards: [ace], hidden: 0 })
  expect(next.columns[1].cards).toEqual([king, queen, jack])
  expect(game.columns[0].hidden).toBe(1)
})

it('requires alternating colors, descending ranks and kings on empty columns', () => {
  const game = deal()
  game.columns[0] = { cards: [], hidden: 0 }
  game.columns[1] = { cards: [king], hidden: 0 }
  const source = { pile: 'waste' } as const
  for (const card of [jack, { ...queen, suit: '♣' as const }]) {
    expect(legal({ ...game, waste: [card] }, source, 1)).toBe(false)
  }
  expect(legal({ ...game, waste: [queen] }, source, 0)).toBe(false)
  expect(legal({ ...game, waste: [king] }, source, 0)).toBe(true)
})

it('checks suit and rank, suggests a playable ace and allows returning it to the tableau', () => {
  const game = deal()
  game.columns = game.columns.map(() => ({ cards: [], hidden: 0 }))
  game.columns[0].cards = [{ rank: '2', suit: '♣' }]
  game.waste = [queen, ace]
  const source = { pile: 'waste' } as const
  expect(hint(game)).toEqual({ source, target: '♥' })
  expect(move(game, source, '♦')).toBe(game)
  const next = move(game, source, '♥')
  expect(next.waste).toEqual([queen])
  expect(legal(next, source, '♦')).toBe(false)
  const restored = move(next, { pile: '♥' }, 0)
  expect(restored.foundations['♥']).toEqual([])
  expect(restored.columns[0].cards.at(-1)).toBe(ace)
})

it('requires all four kings for a win', () => {
  const game = deal()
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'] as const
  for (const suit of suits) game.foundations[suit] = ranks.map(rank => ({ rank, suit }))
  game.waste = [game.foundations['♠'].pop()!]
  expect(won(game)).toBe(false)
  expect(won(move(game, { pile: 'waste' }, '♠'))).toBe(true)
})
