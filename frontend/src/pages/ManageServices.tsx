import { useState } from 'react'
import { ApiError, api } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { ServiceModal } from '@/components/ServiceModal'
import { useLoad } from '@/hooks'
import type { Service } from '@/types'
import { ErrorBox, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { useToast } from '@/ui/Toast'
import { button, primary } from '@/ui/styles'

export function ManageServices() {
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(() => api.services(true).then(r => r.services), [])
  const [modal, setModal] = useState<{ service: Service | null } | null>(null)

  const toggle = async (s: Service) => {
    try {
      await api.setServiceAvailability(s.id, !s.is_available)
      toast(`${s.name} ${s.is_available ? 'disabled' : 'enabled'}`)
      reload()
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Could not update the service.', 'error') }
  }

  return (
    <>
      <PageHeader title="Service Management" subtitle="Everything you need, organized in one place."
        action={<button onClick={() => setModal({ service: null })} className={primary}><Icon name="plus" />Add service</button>} />
      {loading && !data && <Spinner />}
      {error && <ErrorBox message={error} retry={reload} />}
      {data && (
        <div className="grid gap-5 lg:grid-cols-2">
          {data.map(s => (
            <article key={s.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex justify-between">
                <span className="rounded-lg bg-teal-50 p-3 text-teal-700"><Icon name={s.icon} /></span>
                <button aria-pressed={s.is_available} onClick={() => toggle(s)} className={`${button} ${s.is_available ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-700'}`}>{s.is_available ? 'Enabled' : 'Disabled'}</button>
              </div>
              <h2 className="mt-5 font-semibold">{s.name}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{s.description}</p>
              <p className="mt-4 text-sm text-slate-600">Processing time: {s.processing_time}</p>
              <p className="mt-1 text-sm text-slate-600">Required documents: {s.required_documents.length ? s.required_documents.map(d => d.name + (d.is_mandatory ? '' : ' (optional)')).join(', ') : 'None'}</p>
              <button onClick={() => setModal({ service: s })} className={`${button} mt-4 border border-slate-200`}>Edit service<Icon name="arrow" className="h-4 w-4" /></button>
            </article>
          ))}
        </div>
      )}
      {modal && <ServiceModal service={modal.service} close={() => setModal(null)} onSaved={() => { setModal(null); reload() }} />}
    </>
  )
}
