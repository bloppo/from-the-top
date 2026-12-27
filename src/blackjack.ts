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
type Game = {
  phase: 'betting' | 'player' | 'dealer' | 'complete'
  balance: number
  bet: number
  stake: number
  deck: Card[]
  player: Card[]
  dealer: Card[]
  wins: number
  losses: number
  pushes: number
  message: string
}

export const initialGame: Game = {
  phase: 'betting', balance: 1000, bet: 50, stake: 0,
  deck: [], player: [], dealer: [], wins: 0, losses: 0, pushes: 0,
  message: 'Choose your bet, then deal.',
}

type Action =
  | { type: 'chip'; value: typeof chips[number] }
  | { type: 'deal'; deck: Card[] }
  | { type: 'clear' | 'hit' | 'stand' | 'double' | 'dealer' | 'reset' }

export function canDouble(game: Game) {
  return game.phase === 'player' && game.player.length === 2 && game.balance >= game.stake
}

// The wager has already been deducted. Return it on a push or a win.
function finish(game: Game, profit: number, message: string): Game {
  const balance = game.balance + game.stake + profit
  const maxBet = Math.floor(balance / 5) * 5
  return {
    ...game, phase: 'complete', message, balance, bet: Math.min(game.bet, maxBet),
    wins: game.wins + Number(profit > 0),
    losses: game.losses + Number(profit < 0),
    pushes: game.pushes + Number(profit === 0),
  }
}

export function play(game: Game, action: Action): Game {
  if (action.type === 'reset') return initialGame
  const { balance, bet, stake, deck, player, dealer } = game
  if (game.phase === 'betting' || game.phase === 'complete') {
    if (action.type === 'clear' || action.type === 'chip') {
      const amount = action.type === 'chip' ? bet + action.value : 0
      if (amount > balance) return game
      return { ...game, bet: amount }
    }
    if (action.type !== 'deal' || !bet || bet > balance) return game
    const [first, up, second, hole, ...rest] = action.deck
    const hand: Game = {
      ...game, phase: 'player', stake: bet, balance: balance - bet,
      player: [first, second], dealer: [up, hole], deck: rest, message: 'Your turn',
    }
    const natural = total(hand.player) === 21
    if (total(hand.dealer) === 21) {
      return natural ? finish(hand, 0, 'Push · both have blackjack') : finish(hand, -bet, 'Dealer blackjack')
    }
    return natural ? finish(hand, bet * 1.5, 'Blackjack!') : hand
  }

  if (game.phase === 'dealer') {
    if (action.type !== 'dealer') return game
    const score = total(dealer)
    if (score < 17) return { ...game, dealer: [...dealer, deck[0]], deck: deck.slice(1) }
    if (score > 21) return finish(game, stake, 'Dealer busts · you win')
    if (score === total(player)) return finish(game, 0, 'Push · bet returned')
    return score < total(player) ? finish(game, stake, 'You win!') : finish(game, -stake, 'Dealer wins')
  }

  if (action.type === 'stand') return { ...game, phase: 'dealer', message: 'Dealer’s turn' }
  if (action.type !== 'double' && action.type !== 'hit') return game
  const double = action.type === 'double'
  if (double && !canDouble(game)) return game
  const hand = {
    ...game, player: [...player, deck[0]], deck: deck.slice(1),
    stake: double ? stake * 2 : stake, balance: double ? balance - stake : balance,
  }
  const score = total(hand.player)
  if (score > 21) return finish(hand, -hand.stake, 'You bust')
  if (double || score === 21) return { ...hand, phase: 'dealer', message: 'Dealer’s turn' }
  return hand
}
