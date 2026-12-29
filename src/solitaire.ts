import { shuffledDeck } from './blackjack'
import type { Card } from './blackjack'

export type Suit = Card['suit']
export const suits = ['♠', '♥', '♣', '♦'] as const
export const suitNames = { '♠': 'spades', '♥': 'hearts', '♣': 'clubs', '♦': 'diamonds' }
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const isRed = (suit: Suit) => suit === '♥' || suit === '♦'
export const nameOf = (card: Card) => card.rank + ' of ' + suitNames[card.suit]

export type Game = {
  stock: Card[]
  waste: Card[]
  foundations: Record<Suit, Card[]>
  columns: { cards: Card[]; hidden: number }[]
}
export type Target = number | Suit
export type Source = { pile: number; index: number } | { pile: Suit | 'waste' }

export function deal(deck = shuffledDeck()): Game {
  const columns = Array.from({ length: 7 }, (_, hidden) => ({ cards: [] as Card[], hidden }))
  let next = 0
  for (let row = 0; row < 7; row++) {
    for (let col = row; col < 7; col++) columns[col].cards.push(deck[next++])
  }
  return {
    columns, stock: deck.slice(next).reverse(), waste: [],
    foundations: { '♠': [], '♥': [], '♣': [], '♦': [] },
  }
}

export function draw(game: Game): Game {
  const card = game.stock.at(-1)
  if (card) return { ...game, stock: game.stock.slice(0, -1), waste: [...game.waste, card] }
  if (!game.waste.length) return game
  return { ...game, stock: [...game.waste].reverse(), waste: [] }
}

export function stack(game: Game, source: Source): Card[] {
  if ('index' in source) {
    const column = game.columns[source.pile]
    return source.index < column.hidden ? [] : column.cards.slice(source.index)
  }
  return (source.pile === 'waste' ? game.waste : game.foundations[source.pile]).slice(-1)
}

function fitsColumn(card: Card, top?: Card) {
  return top ? isRed(card.suit) !== isRed(top.suit) && ranks.indexOf(card.rank) + 1 === ranks.indexOf(top.rank)
    : card.rank === 'K'
}

export function legal(game: Game, source: Source, target: Target) {
  if (source.pile === target) return false
  const moving = stack(game, source)
  const card = moving[0]
  if (!card) return false
  if (typeof target !== 'number') {
    return moving.length === 1 && card.suit === target && ranks.indexOf(card.rank) === game.foundations[target].length
  }
  return fitsColumn(card, game.columns[target].cards.at(-1)) &&
    moving.every((c, i) => i === 0 || fitsColumn(c, moving[i - 1]))
}

export function move(game: Game, source: Source, target: Target): Game {
  if (!legal(game, source, target)) return game
  const moving = stack(game, source)
  const columns = [...game.columns]
  const foundations = { ...game.foundations }
  let waste = game.waste
  if ('index' in source) {
    const column = columns[source.pile]
    const cards = column.cards.slice(0, source.index)
    columns[source.pile] = { cards, hidden: Math.min(column.hidden, Math.max(0, cards.length - 1)) }
  } else if (source.pile === 'waste') {
    waste = waste.slice(0, -1)
  } else {
    foundations[source.pile] = foundations[source.pile].slice(0, -1)
  }
  if (typeof target === 'number') {
    const column = columns[target]
    columns[target] = { ...column, cards: [...column.cards, ...moving] }
  } else {
    foundations[target] = [...foundations[target], moving[0]]
  }
  return { ...game, columns, foundations, waste }
}

export function won(game: Game) {
  return suits.every(suit => game.foundations[suit].length === 13)
}

export function hint(game: Game): { source: Source; target: Target } | null {
  const sources: Source[] = []
  game.columns.forEach(({ cards, hidden }, pile) => {
    for (let index = hidden; index < cards.length; index++) sources.push({ pile, index })
  })
  if (game.waste.length) sources.push({ pile: 'waste' })
  for (const source of sources) {
    const target = stack(game, source)[0].suit
    if (legal(game, source, target)) return { source, target }
  }
  // Prefer revealing a card, then playing the waste. Avoid moving an entire
  // king column to another empty space, which makes no progress.
  let fallback = null
  for (const source of sources) {
    for (let target = 0; target < 7; target++) {
      if (!legal(game, source, target)) continue
      if (!('index' in source)) return { source, target }
      if (source.index === 0 && !game.columns[target].cards.length) continue
      if (source.index === game.columns[source.pile].hidden && source.index > 0) return { source, target }
      fallback ??= { source, target }
    }
  }
  return fallback
}
