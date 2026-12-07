import { api } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { ServiceCards } from '@/components/ServiceCards'
import { useLoad } from '@/hooks'
import type { Service } from '@/types'
import { ErrorBox, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { button, primary } from '@/ui/styles'

export function Services({ go }: { go: (to: string) => void }) {
  const { data, error, loading, reload } = useLoad(() => api.services().then(r => r.services), [])
  return (
    <>
      <PageHeader title="Available Services" subtitle="Everything you need, organized in one place." />
      <div className="mb-6 rounded-xl border border-teal-100 bg-teal-50 p-5 text-sm leading-6 text-teal-900">
        Official documents, without the runaround. Choose a service below to get started. All requests are reviewed by the Student Affairs team.
      </div>
      {loading && !data && <Spinner />}
      {error && <ErrorBox message={error} retry={reload} />}
      {data && (data.length ? <ServiceCards services={data} onView={(s: Service) => go(`services/${s.id}`)} /> : <p className="text-sm text-slate-600">No services are available right now.</p>)}
    </>
  )
}

export function ServiceDetail({ id, go, onStart }: { id: number; go: (to: string) => void; onStart: (s: Service) => void }) {
  const { data: s, error, loading, reload } = useLoad(() => api.services().then(r => r.services.find(x => x.id === id) ?? null), [id])
  if (loading && !s) return <Spinner />
  if (error) return <ErrorBox message={error} retry={reload} />
  if (!s) return <ErrorBox message="This service is not available." retry={() => go('services')} />
  return (
    <section className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
      <article className="rounded-xl border border-slate-200 bg-white p-7">
        <button className={`${button} mb-5 px-0 text-teal-700`} onClick={() => go('services')}>← All services</button>
        <div className="mb-5 w-fit rounded-xl bg-teal-50 p-4 text-teal-700"><Icon name={s.icon} className="h-8 w-8" /></div>
        <h2 className="text-2xl font-semibold">{s.name}</h2>
        <p className="mt-4 text-sm leading-7 text-slate-600">{s.description}</p>
        <h3 className="mb-3 mt-7 font-semibold">What you’ll need</h3>
        <ul className="space-y-3 text-sm text-slate-600">
          {s.fields.map(f => <li key={f.label} className="flex gap-2"><Icon name="check" className="h-5 w-5 text-teal-700" />{f.label}</li>)}
          {s.required_documents.map(d => <li key={d.id} className="flex gap-2"><Icon name="file" className="h-5 w-5 text-teal-700" />{d.name} <span className="text-xs">({d.is_mandatory ? 'required' : 'optional'})</span></li>)}
          {s.required_documents.length === 0 && <li className="flex gap-2"><Icon name="file" className="h-5 w-5 text-teal-700" />No mandatory attachments. Supporting evidence is optional.</li>}
        </ul>
        <div className="mt-8 border-t border-slate-100 pt-6">
          <h3 className="font-semibold">What happens next?</h3>
          <p className="mt-2 text-sm leading-7 text-slate-600">Submit your form to receive a reference number. Our team reviews your details and any attachments. Follow your request from Pending to Under Review, then Approved or Rejected, with a clear explanation.</p>
        </div>
      </article>
      <aside className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-medium tracking-widest text-slate-600">SERVICE AT A GLANCE</p>
        <div className="my-5 flex gap-3">
          <Icon name="clock" className="h-5 w-5 text-teal-700" />
          <div><p className="text-sm font-semibold">{s.processing_time}</p><p className="mt-1 text-xs text-slate-600">Estimated processing time</p></div>
        </div>
        <p className="mb-6 text-sm leading-6 text-slate-600">Managed by the Student Affairs office. You’ll be notified as your request progresses.</p>
        <button onClick={() => onStart(s)} className={`${primary} w-full`}>Start request<Icon name="arrow" className="h-4 w-4" /></button>
      </aside>
    </section>
  )
}
