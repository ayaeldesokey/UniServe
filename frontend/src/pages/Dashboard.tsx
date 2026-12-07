import { api } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { RequestTable } from '@/components/RequestTable'
import { useLoad } from '@/hooks'
import type { RequestSummary, Stats, User } from '@/types'
import { ErrorBox, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { Logo } from '@/ui/Logo'
import { button, card } from '@/ui/styles'

export function Dashboard({ user, go, openRequest, refreshKey }: { user: User; go: (to: string) => void; openRequest: (r: RequestSummary) => void; refreshKey: number }) {
  const student = user.role === 'Student'
  const { data, error, loading, reload } = useLoad(async () => {
    const [stats, reqs] = await Promise.all([api.stats(), api.requests()])
    return { stats, requests: reqs.requests }
  }, [refreshKey])

  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorBox message={error} retry={reload} />
  const s: Stats = data.stats

  const cards = [
    { label: 'Total Requests', status: '', value: s.total, icon: 'file', color: 'bg-[#edf2f8] text-[#4e6c93]', detail: 'All current and previous requests' },
    { label: 'Pending Requests', status: 'pending', value: s.by_status.Pending, icon: 'clock', color: 'bg-amber-50 text-amber-700', detail: 'Awaiting initial review' },
    { label: 'Under Review', status: 'under-review', value: s.by_status['Under Review'], icon: 'search', color: 'bg-blue-50 text-blue-700', detail: 'Currently being processed' },
    { label: 'Approved Requests', status: 'approved', value: s.by_status.Approved, icon: 'check', color: 'bg-teal-50 text-teal-700', detail: 'Successfully completed' },
    { label: 'Rejected Requests', status: 'rejected', value: s.by_status.Rejected, icon: 'close', color: 'bg-red-50 text-red-700', detail: 'View feedback and next steps' },
  ]
  const goStatus = (slug: string) => go(slug && user.role === 'Employee' ? `requests/${slug}` : slug ? `requests?status=${{ pending: 'Pending', 'under-review': 'Under Review', approved: 'Approved', rejected: 'Rejected' }[slug]}` : 'requests')

  return (
    <>
      <PageHeader accent title={`Welcome back, ${user.full_name.split(' ')[0]}`}
        subtitle={student ? 'Your academic journey, simplified. Here’s where things stand.' : 'A clear overview of your student affairs workspace.'} />

      <section className="relative mb-7 flex min-h-[184px] items-center overflow-hidden rounded-xl bg-[#142c42] px-7 py-7 text-white md:px-8">
        <div className="relative z-10 max-w-lg">
          <p className="mb-3 text-xs font-medium tracking-[.13em] text-teal-200">LESS PAPERWORK. MORE POSSIBILITIES.</p>
          <h2 className="text-2xl font-semibold tracking-tight">Your next step starts here.</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-300">
            {student ? 'Request documents, track your progress, and connect with Student Affairs — all in one place.' : 'Help every student move forward. Review requests and keep your university connected.'}
          </p>
          <button onClick={() => go(student ? 'services' : 'requests')} className={`${button} mt-4 min-h-9 bg-white px-3 text-xs text-[#14243b]`}>
            {student ? 'Explore services' : 'Manage requests'}<Icon name="arrow" className="h-4 w-4" />
          </button>
        </div>
        <div aria-hidden="true" className="absolute -right-12 top-0 hidden h-full w-[39%] items-center justify-center md:flex">
          <div className="absolute h-72 w-72 rounded-full border border-[#3a5868]" />
          <div className="absolute h-56 w-56 rounded-full border border-[#3a5868]" />
          <div className="absolute h-40 w-40 rounded-full border border-[#3a5868]" />
          <div className="-rotate-12 rounded-2xl border border-[#65878c] bg-[#244354] p-8 shadow-2xl"><Logo bare className="h-16 w-16" /></div>
          <span className="absolute right-[24%] top-8 rounded-lg bg-[#159c95] p-2.5 shadow-lg"><Icon name="check" className="h-5 w-5" /></span>
        </div>
      </section>

      <section className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-5">
        {cards.map(c => (
          <button key={c.label} onClick={() => goStatus(c.status)} className={`${card} p-5 text-left transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-teal-600`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-600">{c.label}</span>
              <span className={`rounded-lg p-2 ${c.color}`}><Icon name={c.icon} className="h-5 w-5" /></span>
            </div>
            <p className="mt-2 text-[30px] font-semibold leading-tight">{String(c.value).padStart(2, '0')}</p>
            <p className="mt-2 text-xs text-slate-600">{c.detail}</p>
          </button>
        ))}
      </section>

      {user.role === 'Admin' && (
        <section className="mb-4 grid grid-cols-2 gap-4">
          <button onClick={() => go('users')} className={`${card} flex items-center justify-between p-5 text-left hover:shadow-md`}>
            <span><span className="block text-sm text-slate-600">Active users</span><span className="text-[30px] font-semibold">{String(s.users ?? 0).padStart(2, '0')}</span></span>
            <span className="rounded-lg bg-[#edf2f8] p-2 text-[#4e6c93]"><Icon name="users" className="h-5 w-5" /></span>
          </button>
          <button onClick={() => go('manage-services')} className={`${card} flex items-center justify-between p-5 text-left hover:shadow-md`}>
            <span><span className="block text-sm text-slate-600">Available services</span><span className="text-[30px] font-semibold">{String(s.services ?? 0).padStart(2, '0')}</span></span>
            <span className="rounded-lg bg-teal-50 p-2 text-teal-700"><Icon name="book" className="h-5 w-5" /></span>
          </button>
        </section>
      )}

      <section className="mb-8 mt-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent requests<span className="ml-2 rounded-md border border-slate-200 bg-white px-2 py-0.5 align-middle text-xs font-normal text-slate-600">{s.total}</span></h2>
          <button className={`${button} px-0 text-xs text-teal-700`} onClick={() => go('requests')}>View all requests<Icon name="arrow" className="h-4 w-4" /></button>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <RequestTable rows={data.requests} showStudent={!student} compact onOpen={openRequest} />
        </div>
      </section>
    </>
  )
}
