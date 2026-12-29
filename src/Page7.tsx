import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { CircleHelp, Clock3, Club, Lightbulb, RefreshCw, RotateCcw, Trophy, Undo2, X } from 'lucide-react'
import SolitaireCard from './components/SolitaireCard'
import { deal, draw, hint, legal, move, nameOf, stack, suitNames, suits, won } from './solitaire'
import type { Game, Source, Target } from './solitaire'

const cardSize = 'relative block aspect-[5/7] w-full rounded-[7%]'
const control = 'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-100 disabled:cursor-default disabled:opacity-45'
const slot = 'grid place-items-center border border-dashed border-white/40 bg-black/10 text-[5cqw] text-white/40'
const faceGap = 'clamp(18px,3.55cqw,40px)'

function same(a: Source | null, b: Source) {
  return a?.pile === b.pile && (!('index' in b) || ('index' in a && a.index === b.index))
}

function Timer({ running }: { running: boolean }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!running) return
    const start = Date.now()
    let previous = 0
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000)
      const delta = elapsed - previous
      previous = elapsed
      setSeconds(value => value + delta)
    }, 1000)
    return () => clearInterval(timer)
  }, [running])
  return <span className="inline-flex items-center gap-1.5"><Clock3 size={15} />{[Math.floor(seconds / 60), seconds % 60].map(v => String(v).padStart(2, '0')).join(':')}</span>
}

type Drag = { source: Source; x: number; y: number; left: number; top: number; width: number }

export default function Page7() {
  const [history, setHistory] = useState<Game[]>(() => [deal()])
  const [selected, select] = useState<Source | null>(null)
  const [message, setMessage] = useState('')
  const [drag, setDrag] = useState<Drag | null>(null)
  const start = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const rules = useRef<HTMLDialogElement>(null)
  const game = history[history.length - 1]
  const complete = won(game)
  const count = suits.reduce((sum, suit) => sum + game.foundations[suit].length, 0)

  function clearSelection() {
    select(null)
    setMessage('')
    start.current = null
    setDrag(null)
  }

  function commit(next: Game) {
    if (next === game) return
    clearSelection()
    setHistory([...history, next])
  }

  function choose(target: Target | 'waste', source?: Source) {
    if (suppressClick.current) return
    if (selected && target !== 'waste' && legal(game, selected, target)) {
      commit(move(game, selected, target))
    } else if (source) {
      select(same(selected, source) ? null : source)
      setMessage('')
    } else if (selected) {
      setMessage('Choose a highlighted destination.')
    }
  }

  function toFoundation(source: Source) {
    const cards = stack(game, source)
    if (cards.length === 1) commit(move(game, source, cards[0].suit))
  }

  function showHint() {
    const option = hint(game)
    select(option?.source ?? null)
    if (!option) {
      setMessage(game.stock.length ? 'Draw a card from the stock.' : game.waste.length ?
        'Recycle the waste or try undoing a move.' : 'Try undoing a move or starting a new deal.')
      return
    }
    const { source, target } = option
    setMessage('Move the ' + nameOf(stack(game, source)[0]) + ' to ' +
      (typeof target === 'number' ? 'column ' + (target + 1) : 'the ' + suitNames[target] + ' foundation') + '.')
  }

  function highlight(target: Target | 'waste', source?: Source) {
    if (source && same(selected, source)) return 'ring-[3px] ring-amber-300'
    if (selected && target !== 'waste' && legal(game, selected, target)) return 'ring-[3px] ring-emerald-300'
    return ''
  }

  // A short tap selects. Capture longer gestures so releasing over another
  // column works with mouse, touch and pen, even across overlapping cards.
  function gestures(source: Source) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0 || !e.currentTarget.setPointerCapture) return
        suppressClick.current = false
        const { left, top, width } = e.currentTarget.getBoundingClientRect()
        start.current = { source, x: e.clientX, y: e.clientY, left, top, width }
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const origin = start.current
        if (!origin || !e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const dx = e.clientX - origin.x
        const dy = e.clientY - origin.y
        if (!suppressClick.current && Math.hypot(dx, dy) < 6) return
        suppressClick.current = true
        select(origin.source)
        setMessage('')
        setDrag({ ...origin, left: origin.left + dx, top: origin.top + dy })
      },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        const origin = start.current
        start.current = null
        if (!origin || !suppressClick.current) return
        setDrag(null)
        const drop = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-pile]')?.dataset.pile
        const target = suits.find(s => s === drop) ?? Number(drop)
        if (drop && legal(game, origin.source, target)) commit(move(game, origin.source, target))
        else setMessage('Choose a highlighted destination.')
        window.setTimeout(() => { suppressClick.current = false }, 0)
      },
      onPointerCancel() {
        suppressClick.current = false
        clearSelection()
      },
    }
  }

  const waste = game.waste.at(-1)
  const wasteSource: Source = { pile: 'waste' }
  const stockLabel = game.stock.length ? 'Draw card' : game.waste.length ? 'Recycle waste' : 'Stock empty'
  const active = selected && stack(game, selected)[0]
  return (
    <div className="mx-auto max-w-[1060px] text-emerald-950 tabular-nums">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 font-serif text-3xl font-bold tracking-tight sm:text-4xl"><Club fill="currentColor" size={32} /> Solitaire</h1>
        <div className="flex flex-wrap gap-1.5">
          <button className={control} disabled={history.length === 1} onClick={() => { clearSelection(); setHistory(history.slice(0, -1)) }}><Undo2 size={16} /> Undo</button>
          <button className={control} disabled={complete} onClick={showHint}><Lightbulb size={16} /> Hint</button>
          <button className={control} onClick={() => rules.current?.showModal()}><CircleHelp size={16} /> Rules</button>
          <button className="flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-900 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800" onClick={() => { clearSelection(); setHistory([deal()]) }}><RotateCcw size={15} /> New game</button>
        </div>
      </header>
      <section aria-label="Solitaire table" className="@container relative min-h-[58dvh] rounded-2xl border-4 border-[#61412b] bg-radial-[at_50%_20%] from-[#197559] to-[#093c32] p-2 text-white shadow-lg ring-1 ring-amber-700/50 ring-inset select-none sm:rounded-3xl sm:border-8 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/20 pb-3 text-xs font-medium sm:text-sm">
          <span className="tracking-widest text-amber-200 uppercase">Draw 1</span>
          <span>Moves {history.length - 1}</span>
          <span>Foundation {count}/52</span>
          <Timer key={history.length === 1 ? 'fresh' : 'started'} running={history.length > 1 && !complete} />
        </div>
        <div className="grid grid-cols-7 gap-[1.4cqw]">
          <button aria-label={stockLabel} title={stockLabel} disabled={!game.stock.length && !waste}
            onClick={() => commit(draw(game))} className={cardSize + ' cursor-pointer ' + slot}>
            {game.stock.length ? <><SolitaireCard /><span className="absolute right-0 bottom-0 rounded-tl-md rounded-br-md bg-slate-950/90 px-1.5 text-[clamp(10px,1.5cqw,16px)] text-white">{game.stock.length}</span></> : <RefreshCw size="50%" />}
          </button>
          {waste ? <button aria-label={'Waste, ' + nameOf(waste)} aria-pressed={same(selected, wasteSource)}
            className={cardSize + ' cursor-grab touch-none ' + highlight('waste', wasteSource)}
            {...gestures(wasteSource)} onClick={() => choose('waste', wasteSource)} onDoubleClick={() => toFoundation(wasteSource)}>
            <SolitaireCard card={waste} />
          </button> : <div aria-label="Empty waste" className={cardSize + ' ' + slot} />}
          <div />
          {suits.map(suit => {
            const card = game.foundations[suit].at(-1)
            const source = card ? { pile: suit } : undefined
            return <button key={suit} data-pile={suit}
              aria-label={suitNames[suit] + ' foundation, ' + (card ? nameOf(card) : 'empty')}
              className={cardSize + ' cursor-pointer ' + (source ? 'touch-none' : slot) + ' ' + highlight(suit, source)}
              {...(source && gestures(source))} onClick={() => choose(suit, source)}>
              {card ? <SolitaireCard card={card} /> : <span className="font-serif">{suit}</span>}
            </button>
          })}
        </div>
        <p role="status" className="my-3 min-h-5 text-center text-xs font-medium text-amber-100 sm:text-sm">
          {complete ? 'All four foundations complete!' : message || (active ? nameOf(active) + ' selected' : 'Drag cards or tap a card and its destination.')}
        </p>
        <div className="grid grid-cols-7 items-start gap-[1.4cqw]">
          {game.columns.map(({ cards, hidden }, pile) => (
            <div key={pile} data-pile={pile} className="min-h-[24cqw]" role="group" aria-label={'Column ' + (pile + 1)}>
              {!cards.length && <button className={cardSize + ' cursor-pointer ' + slot + ' ' + highlight(pile)}
                aria-label={'Empty column ' + (pile + 1)} onClick={() => choose(pile)}>K</button>}
              {cards.map((card, index) => {
                const source = { pile, index }
                const top = index === cards.length - 1
                const down = index < hidden
                return (
                  <div key={card.rank + card.suit} className="relative" style={{ height: top ? undefined : down ? 'clamp(7px,1.65cqw,18px)' : faceGap }}>
                    {down ? <div className={cardSize}><SolitaireCard /></div> :
                      <button aria-label={nameOf(card) + ', column ' + (pile + 1)} aria-pressed={same(selected, source)}
                        className={cardSize + ' cursor-grab touch-none focus-visible:outline-4 focus-visible:outline-sky-300 ' +
                          (top || same(selected, source) ? highlight(pile, source) : '')}
                        {...gestures(source)} onClick={() => choose(pile, source)} onDoubleClick={() => toFoundation(source)}>
                        <SolitaireCard card={card} />
                      </button>}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        {drag && <div aria-hidden className="pointer-events-none fixed z-50 rotate-3 opacity-95 drop-shadow-xl"
          style={{ top: drag.top, left: drag.left, width: drag.width }}>
          {stack(game, drag.source).map(card => (
            <div key={card.rank + card.suit} style={{ height: faceGap }}>
              <div className={cardSize}><SolitaireCard card={card} /></div>
            </div>
          ))}
        </div>}
        {complete && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-xl bg-emerald-950/90 text-center">
          <Trophy className="text-amber-300 motion-safe:animate-bounce" size={64} />
          <h2 className="font-serif text-4xl">You won!</h2>
          <p>52 cards in {history.length - 1} moves</p>
          <button className="cursor-pointer rounded-lg bg-amber-200 px-6 py-3 font-bold text-emerald-950" onClick={() => { clearSelection(); setHistory([deal()]) }}>Play again</button>
        </div>}
      </section>
      <dialog ref={rules} aria-labelledby="solitaire-rules" className="m-auto max-h-[85dvh] w-[min(90vw,460px)] space-y-4 rounded-2xl p-6 text-sm text-emerald-950 backdrop:bg-emerald-950/70">
        <button aria-label="Close rules" className="float-right cursor-pointer" onClick={() => rules.current?.close()}><X /></button>
        <h2 id="solitaire-rules" className="font-serif text-2xl font-bold">Klondike Solitaire</h2>
        <p>Build each suit from ace to king in the four foundations at the top. Double-click an exposed card to send it to its foundation when possible.</p>
        <p>Build the seven columns downward in alternating colors. Move one card or a face-up sequence by its first card. Only a king or a sequence starting with a king can fill an empty column.</p>
        <p>Drag or tap to select and move. Amber marks your selection and green marks legal destinations. Newly uncovered cards flip automatically. You can move foundation cards back to the columns.</p>
        <p>Draw one card at a time from the upper left. Recycle the waste as often as you like. Undo reverses the last move, including draws. A random deal may be unwinnable.</p>
      </dialog>
    </div>
  )
}
