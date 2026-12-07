import { api } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { fmtDateTime } from '@/format'
import { useLoad } from '@/hooks'
import type { Notice } from '@/types'
import { Empty, ErrorBox, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { button, outline } from '@/ui/styles'

export function Notifications({ openById, onChanged, refreshKey }: { openById: (id: number) => void; onChanged: () => void; refreshKey: number }) {
  const { data, error, loading, reload, setData } = useLoad(() => api.notifications(), [refreshKey])

  const markAll = async () => {
    await api.markAllRead()
    setData(d => d && { ...d, unread: 0, notifications: d.notifications.map(n => ({ ...n, is_read: true })) })
    onChanged()
  }
  const open = async (n: Notice) => {
    if (!n.is_read) {
      await api.markRead(n.id).catch(() => undefined)
      setData(d => d && { ...d, unread: Math.max(0, d.unread - 1), notifications: d.notifications.map(x => (x.id === n.id ? { ...x, is_read: true } : x)) })
      onChanged()
    }
    if (n.request_id) openById(n.request_id)
  }

  return (
    <>
      <PageHeader title="Notifications" subtitle="Everything you need, organized in one place."
        action={data && data.unread > 0 ? <button onClick={markAll} className={outline}><Icon name="check" className="h-4 w-4" />Mark all as read</button> : undefined} />
      {loading && !data && <Spinner />}
      {error && <ErrorBox message={error} retry={reload} />}
      {data && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {data.notifications.length === 0 && <Empty>You have no notifications yet.</Empty>}
          {data.notifications.map(n => (
            <button key={n.id} onClick={() => open(n)} className={`${button} flex w-full items-start justify-start gap-4 rounded-none border-b border-slate-100 p-6 text-left font-normal last:border-0 hover:bg-slate-50 ${n.is_read ? '' : 'bg-teal-50/40'}`}>
              <span className={`h-fit rounded-full p-3 ${n.is_read ? 'bg-slate-50 text-slate-600' : 'bg-teal-50 text-teal-700'}`}><Icon name="bell" /></span>
              <span className="min-w-0 flex-1">
                <span className="mb-1 flex items-center gap-2 text-sm font-semibold">{n.title}{!n.is_read && <span className="h-2 w-2 rounded-full bg-teal-600" aria-label="Unread" />}</span>
                <span className="block break-words text-sm leading-6 text-slate-600">{n.message}</span>
                <span className="mt-1 block text-xs text-slate-600">{fmtDateTime(n.created_at)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
