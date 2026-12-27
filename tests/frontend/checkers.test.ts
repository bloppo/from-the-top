import { advance, computerMove, legalMoves, newGame, result } from '../../src/checkers'
import type { Position, Side } from '../../src/checkers'

function position(red: number[], black: number[], turn: Side = 'red', kings: number[] = []): Position {
  const board = Array(64).fill(null)
  for (const square of red) board[square] = { side: 'red', king: kings.includes(square) }
  for (const square of black) board[square] = { side: 'black', king: kings.includes(square) }
  return { board, turn, forced: null, history: [] }
}

function move(game: Position, from: number, to: number) {
  const choice = legalMoves(game).find(m => m.from === from && m.to === to)
  if (!choice) throw Error('Illegal test move ' + from + ' to ' + to)
  return advance(game, choice)
}

it('starts with 12 per side, seven red moves and no wraparound', () => {
  const game = newGame()
  for (const side of ['black', 'red']) {
    expect(game.board.filter(p => p?.side === side)).toHaveLength(12)
  }
  expect(game.turn).toBe('red')
  expect(legalMoves(game)).toHaveLength(7)
  expect(legalMoves(game).filter(m => m.from === 40)).toEqual([{ from: 40, to: 33 }])
  expect(computerMove(game, 'Hard')).toBeNull()
})

it('forces captures across the board and locks a chain to one piece', () => {
  const game = position([42, 46, 56], [35, 21, 37])
  expect(legalMoves(game).map(m => m.from)).toEqual([42, 46])
  const next = move(game, 42, 28)
  expect(game.board[35]).not.toBeNull()
  expect(next.board[35]).toBeNull()
  expect(next.forced).toBe(28)
  expect(legalMoves(next)).toEqual([{ from: 28, to: 14, captured: 21 }])
  const done = move(next, 28, 14)
  expect(done.turn).toBe('black')
  expect(done.forced).toBeNull()
  expect(done.board[21]).toBeNull()
})

it('crowns immediately and ends the turn even when a backward jump is possible', () => {
  const game = move(position([17], [10, 12]), 17, 3)
  expect(game.turn).toBe('black')
  expect(game.board[3]?.king).toBe(true)
  expect(legalMoves({ ...game, turn: 'red' })).toEqual([{ from: 3, to: 21, captured: 12 }])
  expect(move(position([17], [49], 'black'), 49, 56).board[56]?.king).toBe(true)
})

it('wins by capture or by blocking the opposing side', () => {
  expect(result(move(position([42], [35]), 42, 28))).toBe('red')
  expect(result(position([8], [1]))).toBe('black')
  expect(result(position([8], [1], 'red', [8]))).toBeNull()
})

it('recognizes threefold repetition and a 40-turn-per-side draw', () => {
  let game = position([56], [7], 'red', [56, 7])
  game.history = ['initial']
  for (let i = 0; i < 2; i++) {
    game = move(game, 56, 49)
    game = move(game, 7, 14)
    game = move(game, 49, 56)
    game = move(game, 14, 7)
  }
  expect(result(game)).toBeNull()
  expect(result(move(game, 56, 49))).toBe('draw')
  game.history = Array.from({ length: 80 }, (_, i) => String(i))
  expect(result(move(game, 56, 49))).toBe('draw')
  const men = { ...position([42], [7]), history: game.history }
  expect(move(men, 42, 33).history).toHaveLength(1)
})

it.each(['Easy', 'Medium', 'Hard'] as const)('%s finishes a compulsory computer jump sequence', level => {
  const game = position([26, 44], [17], 'black')
  const jump = computerMove(game, level)!
  expect(jump.to).toBe(35)
  const next = advance(game, jump)
  expect(computerMove(next, level)).toEqual({ from: 35, to: 53, captured: 44 })
})

it.each(['Medium', 'Hard'] as const)('%s avoids giving up its only piece', level => {
  expect(computerMove(position([35], [17], 'black'), level)).toEqual({ from: 17, to: 24 })
})
