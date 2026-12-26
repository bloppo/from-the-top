import { useEffect, useState } from 'react'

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
    <div className="flex h-full flex-col gap-[7px]">
      <header className="flex h-16 shrink-0 items-center justify-center lg:pl-[15%]">
        <h1 className="text-center text-5xl font-semibold leading-none tracking-[-0.75px]">Page 4</h1>
      </header>
      <div className="p-4 sm:p-6 lg:p-8">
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
    </div>
  )
}
