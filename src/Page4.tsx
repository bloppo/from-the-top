import { useEffect, useState } from 'react'
import { PageHeading } from './PageShell'

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

export default function Page4() {
  const [now, setNow] = useState(() => new Date())
  const [running, setRunning] = useState(true)

  useEffect(() => {
    if (!running) {
      return
    }

    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  const hours = now.getHours()
  const digits = [hours % 12 || 12, now.getMinutes(), now.getSeconds()].map(twoDigits).join(':')

  return (
    <div className="flex h-full flex-col gap-7">
      <PageHeading title="Page 4" description={null} />
      <div className="@container grid min-h-[50dvh] flex-1 place-items-center rounded-2xl bg-[#0F172A] lg:min-h-0">
        <div className="grid justify-items-center gap-8">
          <time
            dateTime={now.toISOString()}
            className="flex items-baseline gap-[0.25em] font-mono text-[min(14cqw,10rem)] font-semibold leading-none text-[#E0F2FE]"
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
  )
}
