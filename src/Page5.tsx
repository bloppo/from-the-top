import { useEffect, useReducer, useRef } from 'react'
import { CircleHelp, Coins, RotateCcw, Spade, X } from 'lucide-react'
import { canDouble, chips, initialGame, play, shuffledDeck, total } from './blackjack'
import type { Card } from './blackjack'
import PlayingCard from './components/PlayingCard'
import './Page5.css'

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
})
const money = (value: number) => dollars.format(value)

function Hand({ name, cards, hide = false }: { name: string; cards: Card[]; hide?: boolean }) {
  const visible = hide ? cards.slice(0, 1) : cards
  return (
    <section className="bj-hand" aria-label={name}>
      <h2>{name} <span>{cards.length ? total(visible) : '–'}</span></h2>
      <div className="bj-cards" data-count={cards.length > 4 ? 'many' : 'few'}>
        {cards.length ? cards.map((card, index) => (
          <PlayingCard key={card.rank + card.suit} card={card} hidden={hide && index === 1} />
        )) : <><div className="bj-slot" /><div className="bj-slot" /></>}
      </div>
    </section>
  )
}

export default function Page5() {
  const [game, dispatch] = useReducer(play, initialGame)
  const rules = useRef<HTMLDialogElement>(null)
  const { phase, balance, bet, wins, losses, pushes, stake } = game
  const betting = phase === 'betting' || phase === 'complete'
  const empty = betting && balance < chips[0]
  const round = wins + losses + pushes + Number(!betting)
  const profit = balance + (betting ? 0 : stake) - initialGame.balance

  useEffect(() => {
    if (phase !== 'dealer') return
    const timer = window.setTimeout(() => dispatch({ type: 'dealer' }), 650)
    return () => window.clearTimeout(timer)
  }, [phase, game.dealer])

  return (
    <div className="blackjack">
      <header className="bj-header">
        <h1><Spade fill="currentColor" aria-hidden /> Blackjack</h1>
        <button onClick={() => rules.current?.showModal()}><CircleHelp size={16} /> Rules</button>
        <button onClick={() => dispatch({ type: 'reset' })}><RotateCcw size={15} /> New game</button>
      </header>
      <div className="bj-table">
        <div className="bj-score">
          <div><small>Balance</small><strong><Coins size={18} />{money(balance)}</strong></div>
          <div><small>{betting ? 'Next bet' : 'In play'}</small><strong>{money(betting ? bet : stake)}</strong></div>
          <div><small>Wins / Losses / Pushes</small><strong>{wins} / {losses} / {pushes}</strong></div>
        </div>
        <Hand key={'dealer' + round} name="Dealer" cards={game.dealer} hide={phase === 'player'} />
        <div className="bj-band">
          <small>Blackjack pays 3 to 2</small>
          <p role="status">{game.message}{empty && ' · Start a new game to refill chips.'}</p>
        </div>
        <Hand key={'player' + round} name="You" cards={game.player} />
        <div className="bj-controls">
          {betting ? <>
            <div className="bj-chips" aria-label="Add to bet" role="group">
              {chips.map(value => (
                <button key={value} className="bj-chip" aria-label={'Add ' + money(value)}
                  disabled={bet + value > balance} onClick={() => dispatch({ type: 'chip', value })}>
                  {money(value)}
                </button>
              ))}
              <button disabled={!bet} onClick={() => dispatch({ type: 'clear' })}>Clear</button>
            </div>
            <button className="bj-action primary" disabled={!bet}
              onClick={() => dispatch({ type: 'deal', deck: shuffledDeck() })}>Deal {money(bet)}</button>
          </> : <>
            <button className="bj-action primary" disabled={phase !== 'player'} onClick={() => dispatch({ type: 'hit' })}>Hit</button>
            <button className="bj-action" disabled={phase !== 'player'} onClick={() => dispatch({ type: 'stand' })}>Stand</button>
            <button className="bj-action" disabled={!canDouble(game)} onClick={() => dispatch({ type: 'double' })}>Double down</button>
          </>}
        </div>
      </div>
      <footer><span>Virtual chips only</span><span>Session total: {profit > 0 ? '+' : ''}{money(profit)}</span></footer>
      <dialog className="bj-rules" ref={rules} aria-labelledby="bj-rules-title">
        <button aria-label="Close rules" onClick={() => rules.current?.close()}><X size={20} /></button>
        <h2 id="bj-rules-title">How to play</h2>
        <p>Beat the dealer without going over 21. Aces count as 1 or 11. Face cards count as 10. Each hand uses a fresh shuffled deck.</p>
        <p>Clear the bet to start at zero, then add chips. Deal starts the hand. Hit takes a card. Stand ends your turn.</p>
        <p>Double down on your first two cards to match your bet and take one last card. The dealer draws to 17 and stands on soft 17.</p>
        <p>A two-card 21 pays 3 to 2. Other wins pay even money. Ties return your bet. The minimum bet is $5.</p>
        <p>New game resets your balance to $1,000 and clears your record. Leaving this page also resets the game.</p>
      </dialog>
    </div>
  )
}
