import { Crown } from 'lucide-react'
import type { Card } from '../blackjack'
import { isRed } from '../solitaire'

// Rows of one or two pips, read from the top of the card.
const patterns: Record<string, number[]> = {
  '2': [1, 1], '3': [1, 1, 1], '4': [2, 2], '5': [2, 1, 2],
  '6': [2, 2, 2], '7': [2, 1, 2, 2], '8': [2, 1, 2, 1, 2],
  '9': [2, 2, 1, 2, 2], '10': [2, 2, 2, 2, 2],
}

export default function SolitaireCard({ card }: { card?: Card }) {
  if (!card) return (
    <span aria-hidden className="absolute inset-0 grid place-items-center rounded-[7%] border-[clamp(2px,0.4cqw,5px)] border-amber-50 bg-[#243e70] bg-[repeating-linear-gradient(45deg,transparent_0_5px,#ffffff35_5px_6px),repeating-linear-gradient(-45deg,transparent_0_5px,#ffffff35_5px_6px)] shadow-md">
      <span className="grid aspect-square w-1/2 rotate-45 place-items-center border border-amber-200/80 bg-[#203863]">
        <span className="-rotate-45 font-serif text-[3cqw] text-amber-100">♣</span>
      </span>
    </span>
  )
  const { rank, suit } = card
  const corner = <>{rank}<span className="font-serif">{suit}</span></>
  return (
    <span aria-hidden className={'absolute inset-0 rounded-[7%] bg-[#fffef8] font-bold leading-none shadow-[0_2px_5px_#001d2280] ring-1 ring-black/15 ' +
      (isRed(suit) ? 'text-rose-700' : 'text-slate-900')}>
      <span className="absolute top-[4%] left-[6%] text-[clamp(11px,2.15cqw,24px)]">{corner}</span>
      <span className="absolute right-[6%] bottom-[4%] rotate-180 text-[clamp(11px,2.15cqw,24px)]">{corner}</span>
      <span className="absolute inset-x-[17%] inset-y-[21%] flex flex-col items-center justify-around font-serif">
        {patterns[rank] ? patterns[rank].map((count, i) => (
          <span key={i} className="flex w-full justify-around text-[2cqw]">{suit.repeat(count).split('').map((pip, j) => <span key={j}>{pip}</span>)}</span>
        )) : rank === 'A' ? <span className="text-[7cqw]">{suit}</span> :
          <span className="flex h-full w-full flex-col items-center justify-center rounded-sm border border-amber-600/50 bg-amber-100/50">
            <Crown size="48%" className="text-amber-600" /><span className="text-[4cqw]">{rank}</span>
          </span>}
      </span>
    </span>
  )
}
