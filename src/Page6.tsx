import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { CircleHelp, Crown, RotateCcw, X } from 'lucide-react'
import { advance, column, computerMove, coordinate, legalMoves, newGame, result, row } from './checkers'
import type { Level, Move, Position, Side } from './checkers'
import './Page6.css'

const levels: Level[] = ['Easy', 'Medium', 'Hard']

function matchStart() {
  return { position: newGame(), last: null as Move | null, selected: null as number | null, notice: '' }
}

function moved(position: Position, last: Move) {
  const next = advance(position, last)
  return { position: next, last, selected: next.forced, notice: '' }
}

function Player({ position, side }: { position: Position; side: Side }) {
  const pieces = position.board.filter(piece => piece?.side === side)
  return (
    <div className="ck-player">
      <span className={'ck-token ' + side} aria-hidden />
      <strong>{side === 'red' ? 'You' : 'Computer'}</strong>
      <span>{pieces.length} left</span>
      <span className="ck-kings"><Crown aria-hidden size={15} />{pieces.filter(p => p?.king).length}<span className="sr-only"> kings</span></span>
    </div>
  )
}

export default function Page6() {
  const [match, setMatch] = useState(matchStart)
  const [level, setLevel] = useState<Level>('Medium')
  const rules = useRef<HTMLDialogElement>(null)
  const { position, selected, last } = match
  const moves = legalMoves(position)
  const winner = result(position, moves)
  const playing = !winner && position.turn === 'red'
  const capture = moves[0]?.captured !== undefined

  useEffect(() => {
    if (winner || position.turn !== 'black') return
    const timer = window.setTimeout(() => {
      const move = computerMove(position, level)
      if (move) setMatch(moved(position, move))
    }, 550)
    return () => window.clearTimeout(timer)
  }, [position, level, winner])

  function choose(square: number) {
    if (!playing) return
    const move = moves.find(m => m.from === selected && m.to === square)
    if (move) {
      setMatch(moved(position, move))
    } else if (position.forced !== null) {
      setMatch({ ...match, notice: 'Finish the jump sequence with the green-ringed piece.' })
    } else if (moves.some(m => m.from === square)) {
      setMatch({ ...match, selected: selected === square ? null : square, notice: '' })
    } else {
      const notice = capture
        ? 'A capture is required. Choose a piece that can jump.'
        : 'That piece is blocked. Choose a marked red piece.'
      setMatch({ ...match, notice })
    }
  }

  const status = winner === 'red' ? 'You win!' : winner === 'black' ? 'Computer wins' :
    winner === 'draw' ? 'Draw' : playing ? 'Your turn' : 'Computer thinking…'
  const hint = winner ? 'Start a new game to play again.' :
    !playing ? 'Black is moving.' : position.forced !== null ? 'Keep jumping with this piece.' :
    capture ? 'A capture is required.' : selected !== null ? 'Choose a destination or another marked piece.' : 'Select a red piece to move.'

  return (
    <div className="checkers">
      <header>
        <h1><Crown aria-hidden /> Checkers</h1>
        <button className="ck-help" onClick={() => rules.current?.showModal()}><CircleHelp size={16} /> Rules</button>
      </header>
      <div className="ck-layout">
        <div className="ck-frame">
          <div className="ck-board" role="group" aria-label="Checkers board">
            {position.board.map((piece, i) => {
              const dark = (row(i) + column(i)) % 2 === 1
              if (!dark) return <div key={i} aria-hidden />
              const source = playing && moves.some(m => m.from === i)
              const target = playing && moves.some(m => m.from === selected && m.to === i)
              const label = piece ? piece.side + (piece.king ? ' king' : ' piece') : 'empty'
              const shift = last?.to === i ? {
                '--dx': (column(last.from) - column(i)) * 100 + '%',
                '--dy': (row(last.from) - row(i)) * 100 + '%',
              } as CSSProperties : undefined
              return (
                <button key={i} className="ck-square" disabled={!playing || (piece?.side !== 'red' && !target)}
                  aria-label={coordinate(i) + ', ' + label + (target ? ', move here' : '')}
                  aria-pressed={selected === i} data-source={source} data-target={target}
                  data-last={last?.from === i || last?.to === i}
                  onClick={() => choose(i)}>
                  {piece && <span className="ck-move" style={shift}>
                    <span className={'ck-token ' + piece.side}>
                      {piece.king && <Crown size="60%" aria-hidden />}
                    </span>
                  </span>}
                </button>
              )
            })}
          </div>
        </div>
        <section className="ck-info" aria-label="Match controls">
          <div className="ck-status" role="status">
            <strong>{status}</strong>
            <p>{match.notice || hint}</p>
          </div>
          <div className="ck-details">
            <Player position={position} side="black" />
            <Player position={position} side="red" />
            <p className="ck-last">Last move <b>{last ? coordinate(last.from) + (last.captured === undefined ? ' → ' : ' × ') + coordinate(last.to) : '—'}</b></p>
            <fieldset>
              <legend>Computer difficulty</legend>
              <div className="ck-level">
                {levels.map(value => <button key={value} aria-pressed={level === value}
                  onClick={() => setLevel(value)}>{value}</button>)}
              </div>
            </fieldset>
            <button className="ck-new" onClick={() => setMatch(matchStart())}><RotateCcw size={16} /> New game</button>
          </div>
        </section>
      </div>
      <dialog ref={rules} aria-labelledby="ck-rules-title">
        <button aria-label="Close rules" onClick={() => rules.current?.close()}><X /></button>
        <h2 id="ck-rules-title">American checkers</h2>
        <p>You play red and move first. Choose a marked piece, then a highlighted destination. Move one dark square diagonally forward.</p>
        <p>When a capture is available, you must jump an opponent into an empty square. Choose any available jump, then keep jumping with that piece while possible.</p>
        <p>Reach the far row to become a king and end your turn. Kings move and jump in either direction, one step or jump at a time.</p>
        <p>Win by taking every opposing piece or blocking every move. A position repeated three times with the same side to play, or 40 turns each without a capture or a regular piece advancing, is a draw.</p>
        <p>Easy moves randomly. Medium looks ahead three turns and Hard looks ahead six. You can change difficulty during the game.</p>
      </dialog>
    </div>
  )
}
