import { StarterPage } from './App'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useEffect, useState } from 'react'

type HelloResponse = {
  message: string
}

type UserResponse = {
  name: string
  username: string
  position: string
  age: number
}

type Notice = {
  title: string
  description: string
}

function fetchApi<T>(api: string, signal?: AbortSignal): Promise<T> {
  return fetch(
    api,
    signal ? { credentials: 'include', signal } : { credentials: 'include' },
  ).then((response) => {
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`)
    }

    return response.json() as Promise<T>
  })
}

function Page2() {
  const [users, setUsers] = useState<UserResponse[]>([])
  const [usersState, setUsersState] = useState<
    'loading' | 'ready' | 'empty' | 'error'
  >('loading')
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    void fetchApi<UserResponse[]>('/api/users', controller.signal)
      .then((dat) => {
        setUsers(dat)
        if (dat.length === 0) {
          setUsersState('empty')
          return
        }

        setUsersState('ready')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }

        const errMsg = 'API call failed'
        console.error(errMsg, error)
        setUsersState('error')
      })

    return () => controller.abort()
  }, [])

  function handleGoodbye() {
    void fetchApi<HelloResponse>('/api/hello')
      .then((data) => {
        setNotice({
          title: 'Goodbye',
          description: data.message,
        })
      })
      .catch((error: unknown) => {
        console.error('Unable to load hello response:', error)
        setNotice({
          title: 'Goodbye',
          description: 'API call failed',
        })
      })
  }

  return (
    <StarterPage layout="flex">
      <button
        type="button"
        className="ml-3 mt-8 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        onClick={() =>
          setNotice({
            title: 'Hello',
            description: 'Hello from Codex',
          })
        }
      >
        Click Me
      </button>
      <Button
        type="button"
        variant="outline"
        className="ml-3 mt-8"
        onClick={handleGoodbye}
      >
        Goodbye
      </Button>
      {usersState === 'loading' && (
        <p role="status" className="ml-3 mt-8 text-sm text-slate-600">
          Loading users...
        </p>
      )}
      {usersState === 'empty' && (
        <p className="ml-3 mt-8 text-sm text-slate-600">No users found.</p>
      )}
      {usersState === 'error' && (
        <p role="alert" className="ml-3 mt-8 text-sm text-red-700">
          Unable to load users.
        </p>
      )}
      {usersState === 'ready' && (
        <div className="ml-3 mt-8 space-y-3">
          <h2 className="text-sm font-semibold text-slate-950">Users</h2>
          <ul className="space-y-2">
            {users.map((user) => (
              <li
                key={user.username}
                className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-600"
              >
                <span className="font-medium text-slate-950">
                  {user.name}
                </span>{' '}
                ({user.username}) — {user.position}, age {user.age}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Dialog
        open={notice !== null}
        onOpenChange={(open) => {
          if (!open) {
            setNotice(null)
          }
        }}
      >
        <DialogContent>
          <DialogTitle>{notice?.title}</DialogTitle>
          <DialogDescription>{notice?.description}</DialogDescription>
          <div className="flex justify-end">
            <DialogClose asChild>
              <Button type="button">Close</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </StarterPage>
  )
}

export default Page2
