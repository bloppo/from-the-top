import { StarterPage } from './App'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useEffect, useState} from 'react'

type HelloResponse = {
  message: string
}

type UserResponse = {
    name: string,
    username: string,
    position: string,
    age: number
}

type FetchCallback<T> = (data:T) => void

type Notice = {
  title: string
  description: string
}


function Page2() {
  const [msg, setMsg] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {

      function fetchApi<T>(api:string,cb:FetchCallback<T>) {
          void fetch(api)
              .then((response) => {
                  if (!response.ok) {
                      throw new Error(`Request failed with status ${response.status}`)
                  }
                  return response.json() as Promise<T> //<HelloResponse>
              })
              .then((data) => cb(data))
              .catch((error: unknown) => {
                  const errMsg = 'Api call failed'
                  console.error(errMsg, error)
                  setMsg(errMsg)
              })
      }

      fetchApi<UserResponse[]>('/api/users',(dat) => {
          const msg = `${dat[0].username} ${dat[0].age} ${dat[0].name} ${dat[0].position}<br />
${dat[1].username} ${dat[1].age} ${dat[1].name} ${dat[1].position}`
          setMsg(msg)
      });

      /*

      fetchApi<HelloResponse>('api/hello',(data) => {
          setMsg(data.message)
      })
*/

      /*
    void fetch('/api/hello')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        return response.json() as Promise<HelloResponse>
      })
      .then((data) => {
        setMsg(data.message)
      })
      .catch((error: unknown) => {
        console.error('Unable to load the greeting:', error)
        setMsg('Unable to load greeting')
      })
      */
  }, [])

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
        onClick={() =>
          setNotice({
            title: 'Goodbye',
            description: 'Goodbye from Codex',
          })
        }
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
