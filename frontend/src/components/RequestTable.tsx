import { fmtDate } from '@/format'
import type { RequestSummary } from '@/types'
import { Badge } from '@/ui/Badge'
import { Empty } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { button } from '@/ui/styles'

export function RequestTable({ rows, showStudent, compact = false, onOpen }: {
  rows: RequestSummary[]; showStudent: boolean; compact?: boolean; onOpen: (r: RequestSummary) => void
}) {
  const shown = compact ? rows.slice(0, 4) : rows
  const heads = ['Request ID', 'Service', ...(showStudent ? ['Student'] : []), 'Submitted on', 'Status', '']
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-y border-slate-100 bg-slate-50/70 text-xs text-slate-600">
          <tr>{heads.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-5 py-3.5 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {shown.map(r => (
            <tr key={r.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
              <td className="whitespace-nowrap px-5 py-5 font-medium text-[#30465e]">{r.reference_number}</td>
              <td className="min-w-48 px-5 py-5">
                {r.service.name}
                {r.subject && <span className="mt-0.5 block text-xs text-slate-600">{r.subject}</span>}
              </td>
              {showStudent && <td className="whitespace-nowrap px-5 py-5">{r.student.name}<span className="block text-xs text-slate-600">{r.student.student_code}</span></td>}
              <td className="whitespace-nowrap px-5 py-5 text-slate-600">{fmtDate(r.submitted_at)}</td>
              <td className="px-5 py-5"><Badge status={r.status} /></td>
              <td className="pr-4">
                <button onClick={() => onOpen(r)} className={`${button} whitespace-nowrap px-2 text-teal-700`}>
                  {compact ? 'View' : 'View details'}<Icon name="chevron" className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 && <Empty>No requests found.</Empty>}
    </div>
  )
}
