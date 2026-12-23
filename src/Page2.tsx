import { useAuth } from './auth'
import { StarterContent } from './App'
import { PageHeading } from './PageShell'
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

function UserDirectory() {
  const [users, setUsers] = useState<UserResponse[]>([])
  const [usersState, setUsersState] = useState<
    'loading' | 'ready' | 'empty' | 'error'
  >('loading')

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

  return (
    <section className="page-card mt-7 space-y-4">
      <h2 className="text-xl font-semibold">Users</h2>
      {usersState === 'loading' && <p role="status" className="text-sm text-slate-600">Loading users...</p>}
      {usersState === 'empty' && <p className="text-sm text-slate-600">No users found.</p>}
      {usersState === 'error' && <p role="alert" className="text-sm text-red-700">Unable to load users.</p>}
      {usersState === 'ready' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table aria-label="Users" className="min-w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-100">
              <tr>
                {['Name', 'Username', 'Position', 'Age'].map((label) => (
                  <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((user) => (
                <tr key={user.username}>
                  <th scope="row" className="px-4 py-4 font-medium text-slate-900">{user.name}</th>
                  <td className="px-4 py-4">{user.username}</td>
                  <td className="px-4 py-4">{user.position}</td>
                  <td className="px-4 py-4">{user.age}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Page2() {
  const canReadUsers = useAuth().permissions.includes('users:read')
  const [notice, setNotice] = useState<Notice | null>(null)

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
    <>
      <PageHeading title="Page 2" description={canReadUsers ? 'View users and their details.' : 'Messages and starter resources.'}>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="action-primary"
            onClick={() => setNotice({ title: 'Hello', description: 'Hello from Codex' })}
          >
            Click Me
          </button>
          <button type="button" className="action-secondary" onClick={handleGoodbye}>
            Goodbye
          </button>
        </div>
      </PageHeading>
      {canReadUsers && <UserDirectory />}
      <StarterContent />
      <Dialog
        open={notice !== null}
        onOpenChange={(open) => {
          if (!open) {
            setNotice(null)
          }
        }}
      >
        <DialogContent overlayClassName="bg-slate-900/[0.36]!" className="max-w-[480px]! border-slate-200!">
          <DialogTitle className="text-2xl! leading-8!">{notice?.title}</DialogTitle>
          <DialogDescription>{notice?.description}</DialogDescription>
          <div className="flex justify-end">
            <DialogClose asChild>
              <button type="button" className="action-primary">Close</button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default Page2
