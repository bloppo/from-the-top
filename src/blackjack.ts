const suits = ['♠', '♥', '♦', '♣'] as const
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
export type Card = { suit: typeof suits[number]; rank: typeof ranks[number] }

export function shuffledDeck(): Card[] {
  const deck = suits.flatMap(suit => ranks.map(rank => ({ suit, rank })))
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export function total(cards: Card[]) {
  let score = 0
  let aces = 0
  for (const { rank } of cards) {
    if (rank === 'A') aces++
    score += rank === 'A' ? 1 : Number(rank) || 10
  }
  return aces && score <= 11 ? score + 10 : score
}

export const chips = [5, 10, 25, 50, 100] as const

type Hand = { cards: Card[]; wager: number; result?: string }
type Game = {
  phase: 'betting' | 'insurance' | 'player' | 'dealer' | 'complete'
  balance: number
  bet: number
  deck: Card[]
  hands: Hand[]
  active: number
  dealer: Card[]
  insuranceProfit: number
  wins: number
  losses: number
  pushes: number
  message: string
}

export const initialGame: Game = {
  phase: 'betting', balance: 1000, bet: 50, insuranceProfit: 0,
  deck: [], hands: [], active: 0, dealer: [], wins: 0, losses: 0, pushes: 0,
  message: 'Choose your bet, then deal.',
}

type Action =
  | { type: 'chip'; value: typeof chips[number] }
  | { type: 'deal'; deck: Card[] }
  | { type: 'clear' | 'hit' | 'stand' | 'double' | 'dealer' | 'reset' | 'split' | 'insure' | 'decline' }

export function canDouble(game: Game) {
  const hand = game.hands[game.active]
  return game.phase === 'player' && hand.cards.length === 2 && game.balance >= hand.wager
}

export function canSplit(game: Game) {
  if (!canDouble(game) || game.hands.length !== 1) return false
  const [first, second] = game.hands[0].cards
  return first.rank === second.rank
}

function outcome(hand: Hand, dealer: Card[], split: boolean) {
  const player = total(hand.cards)
  const house = total(dealer)
  const natural = !split && hand.cards.length === 2 && player === 21
  if (house === 21 && dealer.length === 2) {
    return natural ? { rate: 0, result: 'Push · both have blackjack' } : { rate: -1, result: 'Dealer blackjack' }
  }
  if (natural) return { rate: 1.5, result: 'Blackjack!' }
  if (player > 21) return { rate: -1, result: 'You bust' }
  if (house > 21) return { rate: 1, result: 'Dealer busts · you win' }
  if (player === house) return { rate: 0, result: 'Push · bet returned' }
  return player > house ? { rate: 1, result: 'You win!' } : { rate: -1, result: 'Dealer wins' }
}

// Wagers are deducted when placed. Insurance has already settled separately.
function finish(game: Game): Game {
  let { balance, wins, losses, pushes } = game
  const hands = game.hands.map(hand => {
    const { rate, result } = outcome(hand, game.dealer, game.hands.length > 1)
    balance += hand.wager * (1 + rate)
    if (rate > 0) wins++
    else if (rate < 0) losses++
    else pushes++
    return { ...hand, result }
  })
  return {
    ...game, phase: 'complete', hands, balance, wins, losses, pushes,
    bet: Math.min(game.bet, Math.floor(balance / 5) * 5),
    message: hands.length === 1 ? hands[0].result : 'Both hands settled',
  }
}

function checkNaturals(game: Game): Game {
  if (total(game.dealer) === 21 || total(game.hands[0].cards) === 21) return finish(game)
  return { ...game, phase: 'player', message: 'Your turn' }
}

function nextTurn(game: Game, start: number): Game {
  const active = game.hands.findIndex((hand, i) => i >= start && total(hand.cards) < 21)
  if (active !== -1) return { ...game, active, message: 'Your turn · hand ' + (active + 1) }
  if (game.hands.every(hand => total(hand.cards) > 21)) return finish(game)
  return { ...game, phase: 'dealer', message: 'Dealer’s turn' }
}

export function play(game: Game, action: Action): Game {
  if (action.type === 'reset') return initialGame
  const { balance, bet, deck, hands, active, dealer } = game
  if (game.phase === 'betting' || game.phase === 'complete') {
    if (action.type === 'clear' || action.type === 'chip') {
      const amount = action.type === 'chip' ? bet + action.value : 0
      if (amount > balance) return game
      return { ...game, bet: amount }
    }
    if (action.type !== 'deal' || !bet || bet > balance) return game
    const [first, up, second, hole, ...rest] = action.deck
    const round = {
      ...game, balance: balance - bet, active: 0, insuranceProfit: 0,
      hands: [{ cards: [first, second], wager: bet }], dealer: [up, hole], deck: rest,
    }
    if (up.rank === 'A') return { ...round, phase: 'insurance', message: 'Dealer shows an ace. Take insurance?' }
    return checkNaturals(round)
  }

  if (game.phase === 'insurance') {
    if (action.type === 'decline') return checkNaturals(game)
    if (action.type !== 'insure' || balance < bet / 2) return game
    const insuranceProfit = total(dealer) === 21 ? bet : -bet / 2
    return checkNaturals({ ...game, insuranceProfit, balance: balance + insuranceProfit })
  }

  if (game.phase === 'dealer') {
    if (action.type !== 'dealer') return game
    if (total(dealer) < 17) return { ...game, dealer: [...dealer, deck[0]], deck: deck.slice(1) }
    return finish(game)
  }

  const hand = hands[active]
  if (action.type === 'split' && canSplit(game)) {
    const split = {
      ...game, balance: balance - hand.wager, deck: deck.slice(2),
      hands: hand.cards.map((card, i) => ({ cards: [card, deck[i]], wager: hand.wager })),
    }
    return nextTurn(split, hand.cards[0].rank === 'A' ? 2 : 0)
  }
  if (action.type === 'stand') return nextTurn(game, active + 1)
  if (action.type !== 'double' && action.type !== 'hit') return game
  const double = action.type === 'double'
  if (double && !canDouble(game)) return game
  const extra = double ? hand.wager : 0
  const updated = { cards: [...hand.cards, deck[0]], wager: hand.wager + extra }
  const round = {
    ...game, balance: balance - extra, deck: deck.slice(1),
    hands: hands.map((h, i) => i === active ? updated : h),
  }
  return double || total(updated.cards) >= 21 ? nextTurn(round, active + 1) : round
}
