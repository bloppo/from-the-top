import { memo, useEffect, useState } from 'react'
import { authenticatedFetch, useAuth } from './auth'

type User = { username: string; roles: string[]; disabled: boolean }

const UsersTable = memo(function UsersTable() {
  const [users, setUsers] = useState<User[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function loadUsers() {
      try {
        const response = await authenticatedFetch('/api/users/manage', { signal })
        if (!response.ok) throw new Error('Unable to load users')
        const data: User[] = await response.json()
        if (!signal.aborted) setUsers(data)
      } catch {
        if (!signal.aborted) setFailed(true)
      }
    }
    void loadUsers()
    return () => controller.abort()
  }, [])

  return (
    <div className="mx-auto mt-1.5 max-h-96 min-h-25 w-full max-w-3xl overflow-auto border border-gray-300">
      <table aria-label="Users" className="w-full min-w-[420px] table-fixed border-separate border-spacing-0 bg-white text-left text-[15px] text-slate-700 [overflow-wrap:anywhere] [&_tr>*]:h-12 [&_tr>*]:border-gray-300 [&_tr>*]:px-4 [&_tr>*:not(:last-child)]:border-r [&_tbody_tr:not(:last-child)>td]:border-b">
        <thead className="sticky top-0 bg-blue-200 text-blue-900">
          <tr>
            <th scope="col" className="w-[39%] border-b font-semibold">Username</th>
            <th scope="col" className="w-[31.25%] border-b font-semibold">Role</th>
            <th scope="col" className="border-b font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {users?.length ? users.map(user => (
            <tr key={user.username} className="odd:bg-blue-50 even:bg-blue-100">
              <td>{user.username}</td>
              <td>{user.roles.join(', ') || 'Unassigned'}</td>
              <td>{user.disabled ? 'Inactive' : 'Active'}</td>
            </tr>
          )) : (
            <tr>
              <td colSpan={3}>
                {failed ? <span role="alert">Unable to load users.</span> : (
                  <span role="status">{users ? 'No users found.' : 'Loading users…'}</span>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
})

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

type Mark = 'X' | 'O'
type Cell = Mark | null

const winningLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]

function getWinner(board: Cell[]) {
  for (const [first, second, third] of winningLines) {
    if (
      board[first] &&
      board[first] === board[second] &&
      board[first] === board[third]
    ) {
      return board[first]
    }
  }
  return null
}

function chooseComputerMove(board: Cell[]) {
  const scores = new Map<string, number>()

  function minimax(position: Cell[], turn: Mark): number {
    const winner = getWinner(position)
    if (winner) {
      // Prefer earlier wins and delay unavoidable losses.
      const value = 10 - position.filter(Boolean).length
      return winner === 'O' ? value : -value
    }
    if (position.every(Boolean)) return 0

    const key = position.join(',') + turn
    const cached = scores.get(key)
    if (cached !== undefined) return cached

    let best = turn === 'O' ? -Infinity : Infinity
    for (let i = 0; i < position.length; i++) {
      if (position[i]) continue
      const next = [...position]
      next[i] = turn
      const score = minimax(next, turn === 'O' ? 'X' : 'O')
      best = turn === 'O' ? Math.max(best, score) : Math.min(best, score)
    }
    scores.set(key, best)
    return best
  }

  let bestMove = -1
  let bestScore = -Infinity
  for (let i = 0; i < board.length; i++) {
    if (board[i]) continue
    const next = [...board]
    next[i] = 'O'
    const score = minimax(next, 'X')
    if (score > bestScore) {
      bestScore = score
      bestMove = i
    }
  }
  return bestMove
}

function getGameStatus(board: Cell[]) {
  const winner = getWinner(board)
  if (winner === 'X') return 'You win!'
  if (winner === 'O') return 'Computer wins!'
  if (board.every(Boolean)) return 'Draw game'
  return board.filter(Boolean).length % 2 === 0 ? 'Your turn' : 'Computer thinking...'
}

export default function Page4() {
  const { permissions } = useAuth()
  const [now, setNow] = useState(() => new Date())
  const [running, setRunning] = useState(true)
  const [board, setBoard] = useState<Cell[]>(() => Array(9).fill(null))

  useEffect(() => {
    if (!running) {
      return
    }

    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  const gameOver = Boolean(getWinner(board)) || board.every(Boolean)

  useEffect(() => {
    if (
      gameOver ||
      board.filter(Boolean).length % 2 === 0
    ) {
      return
    }

    const timer = window.setTimeout(() => {
      setBoard((current) => {
        if (getWinner(current) || current.filter(Boolean).length % 2 === 0) return current
        const move = chooseComputerMove(current)
        if (move === -1) return current
        const next = [...current]
        next[move] = 'O'
        return next
      })
    }, 300)

    return () => window.clearTimeout(timer)
  }, [board, gameOver])

  function playCell(index: number) {
    if (board[index] || gameOver || board.filter(Boolean).length % 2 !== 0) {
      return
    }
    setBoard((current) => {
      const next = [...current]
      next[index] = 'X'
      return next
    })
  }

  function resetGame() {
    setBoard(Array(9).fill(null))
  }

  const hours = now.getHours()
  const digits = [hours % 12 || 12, now.getMinutes(), now.getSeconds()].map(twoDigits).join(':')

  return (
    <div className="flex h-full flex-col gap-[7px]">
      <header className="flex h-16 shrink-0 items-center justify-center">
        <h1 className="text-center text-5xl font-semibold leading-none tracking-[-0.75px]">Page 4 Ho !</h1>
      </header>
      <div className="shrink-0 p-4 sm:p-6 lg:p-8">
        <div className="@container mx-auto grid min-h-[25dvh] w-1/2 place-items-center rounded-2xl bg-[#0F172A] p-8 sm:p-12 lg:min-h-0">
          <div className="grid justify-items-center gap-8">
            <time
              dateTime={now.toISOString()}
              className="flex items-baseline gap-[0.25em] font-mono text-[min(7cqw,5rem)] font-semibold leading-none text-[#E0F2FE]"
            >
              {digits}{' '}
              <span className="text-[0.4em]">{hours < 12 ? 'AM' : 'PM'}</span>
            </time>
            <button
              type="button"
              onClick={() => setRunning((current) => !current)}
              className="rounded-lg bg-[#E0F2FE] px-4 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-white"
            >
              {running ? 'Stop clock' : 'Start clock'}
            </button>
          </div>
        </div>
      </div>
      <section aria-labelledby="tic-tac-toe-heading" className="mx-auto w-full max-w-[298.5px] rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 id="tic-tac-toe-heading" className="text-xl font-semibold text-slate-950">
            Tic-tac-toe
          </h2>
          <button
            type="button"
            onClick={resetGame}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"
          >
            Reset
          </button>
        </div>
        <p aria-live="polite" className="mt-2 text-sm text-slate-600">
          {getGameStatus(board)}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-1.5" aria-label="Tic-tac-toe board">
          {board.map((cell, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Cell ${index + 1}${cell ? `, ${cell}` : ''}`}
              onClick={() => playCell(index)}
              disabled={Boolean(cell) || gameOver}
              className="grid aspect-square place-items-center rounded-lg border border-slate-300 text-2xl font-bold text-slate-950 disabled:bg-slate-100"
            >
              {cell}
            </button>
          ))}
        </div>
      </section>
      {permissions.includes('users:read') && <UsersTable />}
    </div>
  )
}
