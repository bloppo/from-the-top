import type { Card } from '../blackjack'

const names = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' }

export default function PlayingCard({ card, hidden }: { card: Card; hidden: boolean }) {
  const { rank, suit } = card
  return (
    <div className="bj-card" role="img" aria-label={hidden ? 'Face-down card' : rank + ' of ' + names[suit]}>
      <div className={hidden ? 'bj-flip concealed' : 'bj-flip'}>
        <div className="bj-back" />
        <div className="bj-face" data-red={suit === '♥' || suit === '♦'}>
          {!hidden && <><b>{rank}</b><span>{suit}</span><b>{rank}</b></>}
        </div>
      </div>
    </div>
  )
}
