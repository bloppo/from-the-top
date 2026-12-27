export type Side = 'red' | 'black'
export type Level = 'Easy' | 'Medium' | 'Hard'
export type Piece = { side: Side; king: boolean }
export type Board = (Piece | null)[]
export type Move = { from: number; to: number; captured?: number }
export type Position = {
  board: Board
  turn: Side
  forced: number | null
  history: string[]
}

export const row = (square: number) => Math.floor(square / 8)
export const column = (square: number) => square % 8
export const coordinate = (square: number) => 'abcdefgh'[column(square)] + (8 - row(square))
const crownRow = (side: Side) => side === 'red' ? 0 : 7

function key(board: Board, turn: Side) {
  return turn + board.map(p => {
    if (!p) return '.'
    const letter = p.side[0]
    return p.king ? letter.toUpperCase() : letter
  }).join('')
}

export function newGame(): Position {
  const board: Board = Array.from({ length: 64 }, (_, i) => {
    const y = row(i)
    if ((y + column(i)) % 2 === 0 || y === 3 || y === 4) return null
    return { side: y < 3 ? 'black' : 'red', king: false }
  })
  return { board, turn: 'red', forced: null, history: [key(board, 'red')] }
}

function inside(x: number, y: number) {
  return x >= 0 && x < 8 && y >= 0 && y < 8
}

function movesFor(board: Board, from: number, jumps: Move[], steps?: Move[]) {
  const piece = board[from]
  if (!piece) return
  const directions = piece.king ? [-1, 1] : [piece.side === 'red' ? -1 : 1]
  for (const dy of directions) {
    for (const dx of [-1, 1]) {
      const x = column(from) + dx
      const y = row(from) + dy
      if (!inside(x, y)) continue
      const near = y * 8 + x
      if (!board[near]) {
        steps?.push({ from, to: near })
      } else if (board[near].side !== piece.side && inside(x + dx, y + dy)) {
        const to = near + dy * 8 + dx
        if (!board[to]) jumps.push({ from, to, captured: near })
      }
    }
  }
}

export function legalMoves({ board, turn, forced }: Position) {
  const jumps: Move[] = []
  if (forced !== null) {
    movesFor(board, forced, jumps)
    return jumps
  }
  const steps: Move[] = []
  board.forEach((piece, i) => {
    if (piece?.side === turn) movesFor(board, i, jumps, steps)
  })
  return jumps.length ? jumps : steps
}

// Only positions after completed turns count toward repetition. A capture
// or a man's advance makes all earlier positions unreachable.
export function advance(position: Position, move: Move): Position {
  const { from, to, captured } = move
  const { turn, history } = position
  const board = position.board.slice()
  const piece = board[from]!
  const promoted = !piece.king && row(to) === crownRow(turn)
  board[from] = null
  board[to] = promoted ? { ...piece, king: true } : piece
  if (captured !== undefined) {
    board[captured] = null
    if (!promoted) {
      const more: Move[] = []
      movesFor(board, to, more)
      if (more.length) return { board, turn, forced: to, history: [] }
    }
  }
  const next = turn === 'red' ? 'black' : 'red'
  const stamp = key(board, next)
  return {
    board, turn: next, forced: null,
    history: captured === undefined && piece.king ? [...history, stamp] : [stamp],
  }
}

export function result(position: Position, moves = legalMoves(position)) {
  if (!moves.length) return position.turn === 'red' ? 'black' : 'red'
  const { history } = position
  if (history.length >= 81) return 'draw'
  if (history.length >= 5 && history.filter(entry => entry === history.at(-1)).length >= 3) return 'draw'
  return null
}

function evaluate(board: Board) {
  let score = 0
  board.forEach((piece, square) => {
    if (!piece) return
    const progress = piece.side === 'black' ? row(square) : 7 - row(square)
    const center = column(square) >= 2 && column(square) <= 5 ? 4 : 0
    const value = (piece.king ? 180 : 100 + progress * 5) + center
    score += piece.side === 'black' ? value : -value
  })
  return score
}

// Black maximizes the score. A multi-jump uses just one turn of search depth.
function search(position: Position, depth: number, alpha: number, beta: number): number {
  const moves = legalMoves(position)
  const winner = result(position, moves)
  if (winner === 'draw') return 0
  if (winner) return winner === 'black' ? 10000 + depth : -10000 - depth
  if (depth === 0) return evaluate(position.board)
  const maximize = position.turn === 'black'
  let best = maximize ? -Infinity : Infinity
  for (const move of moves) {
    const next = advance(position, move)
    const value = search(next, next.forced === null ? depth - 1 : depth, alpha, beta)
    if (maximize) {
      best = Math.max(best, value)
      alpha = Math.max(alpha, best)
    } else {
      best = Math.min(best, value)
      beta = Math.min(beta, best)
    }
    if (alpha >= beta) break
  }
  return best
}

export function computerMove(position: Position, level: Level): Move | null {
  const moves = legalMoves(position)
  if (position.turn !== 'black' || result(position, moves)) return null
  if (level === 'Easy') return moves[Math.floor(Math.random() * moves.length)]
  const depth = level === 'Medium' ? 3 : 6
  let best = moves[0]
  let score = -Infinity
  for (const move of moves) {
    const next = advance(position, move)
    const value = search(next, next.forced === null ? depth - 1 : depth, score, Infinity)
    if (value > score) {
      score = value
      best = move
    }
  }
  return best
}
