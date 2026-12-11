import { StarterPage } from './App'
import { Button } from '@/components/ui/button'
import { useEffect, useState } from 'react'

type HelloResponse = {
  message: string
}

function Page2() {
  const [msg, setMsg] = useState('')

  useEffect(() => {
    void fetch('/api/hello')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        return response.json() as Promise<HelloResponse>
      })
      .then((data) => setMsg(data.message))
      .catch((error: unknown) => {
        console.error('Unable to load the greeting:', error)
        setMsg('Unable to load greeting')
      })
  }, [])

  return (
    <StarterPage layout="flex">
      <button
        type="button"
        className="ml-3 mt-8 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        onClick={() => window.alert('Hello from Codex')}
      >
        Click Me
      </button>
      <Button
        type="button"
        variant="outline"
        className="ml-3 mt-8"
        onClick={() => window.alert('Goodbye from Codex')}
      >
        Goodbye
      </Button>
      <p>{msg}</p>
    </StarterPage>
  )
}

export default Page2
