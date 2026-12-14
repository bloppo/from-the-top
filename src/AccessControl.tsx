import PageHeader from './PageHeader'

function AccessControl() {
  return (
    <main className="h-screen overflow-hidden bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8 sm:py-10">
      <div className="mx-auto h-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)]">
        <div className="flex h-full min-h-0 flex-col lg:flex-row">
          <PageHeader />
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <section className="px-6 py-10 sm:px-10 sm:py-14 lg:px-16">
              <h1 className="text-4xl font-semibold tracking-[-0.06em] text-slate-950 sm:text-5xl">
                Access Control
              </h1>
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}

export default AccessControl
