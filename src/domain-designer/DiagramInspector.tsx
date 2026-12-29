import type { ComponentProps } from 'react'
import { X } from 'lucide-react'
import ModelDetails from './ModelDetails'

export default function DiagramInspector({ close, ...props }: ComponentProps<typeof ModelDetails> & { close: () => void }) {
  return <div className="min-w-0 overflow-auto rounded-xl bg-white lg:max-h-[70vh]">
    <button onClick={close} className="ml-auto flex items-center gap-1 p-2 text-sm text-slate-600">
      <X size={16} /> Close inspector
    </button>
    <ModelDetails {...props} />
  </div>
}
