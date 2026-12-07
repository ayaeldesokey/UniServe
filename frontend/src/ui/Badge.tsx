import type { Status } from '@/types'

const colors: Record<Status, string> = {
  Pending: 'bg-amber-50 text-amber-800',
  'Under Review': 'bg-blue-50 text-blue-700',
  Approved: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-red-50 text-red-700',
}

export function Badge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${colors[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}
