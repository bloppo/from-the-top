import { StarterPage } from './App'
import { Button } from '@/components/ui/button'

function Page2() {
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
    </StarterPage>
  )
}

export default Page2
