import { useState } from 'react'
import { api } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { RequestTable } from '@/components/RequestTable'
import { useDebounced, useLoad } from '@/hooks'
import { STATUSES, type RequestSummary, type Status, type User } from '@/types'
import { ErrorBox, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { field, primary } from '@/ui/styles'

const TITLES: Record<string, string> = {
  requests: 'All Requests', complaints: 'Complaints', 'requests/pending': 'Pending Requests', 'requests/under-review': 'Under Review',
  'requests/approved': 'Approved Requests', 'requests/rejected': 'Rejected Requests',
}
const FIXED_STATUS: Record<string, Status> = {
  'requests/pending': 'Pending', 'requests/under-review': 'Under Review', 'requests/approved': 'Approved', 'requests/rejected': 'Rejected',
}

export function requestsTitle(path: string, role: User['role']) {
  if (path === 'requests' && role === 'Student') return 'My Requests'
  return TITLES[path] ?? 'Requests'
}

export function Requests({ user, path, initialStatus, openRequest, onNew, refreshKey }: {
  user: User; path: string; initialStatus: string; openRequest: (r: RequestSummary) => void; onNew: () => void; refreshKey: number
}) {
  const student = user.role === 'Student'
  const fixed = FIXED_STATUS[path]
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(initialStatus)
  const dq = useDebounced(q)
  const effective = fixed ?? status
  const { data, error, loading, reload } = useLoad(
    () => api.requests({ q: dq || undefined, status: effective || undefined, category: path === 'complaints' ? 'Complaint' : undefined }).then(r => r.requests),
    [dq, effective, path, refreshKey])

  return (
    <>
      <PageHeader title={requestsTitle(path, user.role)} subtitle="Everything you need, organized in one place."
        action={student ? <button onClick={onNew} className={primary}><Icon name="plus" className="h-4 w-4" />New Request</button> : undefined} />
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {student && path === 'requests' && (
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold">All your requests, in one place</h2>
            <p className="mt-1 text-sm text-slate-600">Browse current and previous requests, including those under review.</p>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="relative w-full sm:w-80">
            <Icon name="search" className="absolute left-3 top-3.5 h-4 w-4 text-slate-600" />
            <input aria-label="Search requests" placeholder="Search reference, service, or student..." className={`${field} pl-10`} value={q} onChange={e => setQ(e.target.value)} />
          </div>
          {!fixed && (
            <select className={`${field} sm:w-44`} aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </select>
          )}
        </div>
        {loading && !data && <Spinner />}
        {error && <div className="p-5"><ErrorBox message={error} retry={reload} /></div>}
        {data && <RequestTable rows={data} showStudent={!student} onOpen={openRequest} />}
      </section>
    </>
  )
}
