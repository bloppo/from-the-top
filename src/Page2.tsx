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
    name: string,
    username: string,
    position: string,
    age: number
}

type Notice = {
  title: string
  description: string
}

function fetchApi<T>(api: string): Promise<T> {
  return fetch(api, { credentials: 'include' }).then((response) => {
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`)
    }

    return response.json() as Promise<T>
  })
}

function Page2() {
  const [msg, setMsg] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    void fetchApi<UserResponse[]>('/api/users')
      .then((dat) => {
        const user = dat[0]
        if (!user) {
          setMsg('No users found')
          return
        }

        setMsg(
          dat
            .map(
              (user) =>
                `${user.username} ${user.age} ${user.name} ${user.position}`,
            )
            .join('\n'),
        )
      })
      .catch((error: unknown) => {
        const errMsg = 'API call failed'
        console.error(errMsg, error)
        setMsg(errMsg)
      })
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
      {msg && (
        <p className="ml-3 mt-8 text-sm text-slate-600">
          Latest server response: {msg}
        </p>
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
