import type { Service } from '@/types'
import { Icon } from '@/ui/Icon'
import { button } from '@/ui/styles'

export function ServiceCards({ services, onView }: { services: Service[]; onView: (s: Service) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {services.map(s => (
        <article key={s.id} className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md">
          <div className="mb-4 flex items-center justify-between">
            <span className="rounded-xl bg-[#edf7f6] p-3 text-teal-700"><Icon name={s.icon} className="h-6 w-6" /></span>
            <span className="rounded bg-slate-50 px-2 py-1 text-xs uppercase text-slate-600">{s.category === 'Complaint' ? 'Student support' : 'University service'}</span>
          </div>
          <h3 className="mb-2 text-[15px] font-semibold">{s.name}</h3>
          <p className="mb-5 text-sm leading-6 text-slate-600">{s.description}</p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <span className="flex items-center gap-1.5 text-xs text-slate-600"><Icon name="clock" className="h-3.5 w-3.5" />{s.processing_time}</span>
            <button className={`${button} -mr-2 px-2 text-teal-700`} onClick={() => onView(s)}>View service<Icon name="arrow" className="h-4 w-4" /></button>
          </div>
        </article>
      ))}
    </div>
  )
}
