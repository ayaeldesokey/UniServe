import { useState } from 'react'
import { ApiError, api } from '@/api'
import type { Category, RequiredDoc, Service, ServiceField } from '@/types'
import { Field } from '@/ui/Bits'
import { ICON_NAMES, Icon } from '@/ui/Icon'
import { Modal } from '@/ui/Modal'
import { useToast } from '@/ui/Toast'
import { button, field, fieldError, primary } from '@/ui/styles'

export function ServiceModal({ service, close, onSaved }: { service: Service | null; close: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [f, setF] = useState({
    name: service?.name ?? '', description: service?.description ?? '', processing_time: service?.processing_time ?? '',
    category: (service?.category ?? 'Document') as Category, icon: service?.icon ?? 'file', is_available: service?.is_available ?? true,
  })
  const [docs, setDocs] = useState<RequiredDoc[]>(service?.required_documents ?? [])
  const [fields, setFields] = useState<(ServiceField & { optionsText: string })[]>(
    (service?.fields ?? []).map(x => ({ ...x, optionsText: x.options.join(', ') })))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const cls = (k: string) => `${field} ${errors[k] ? fieldError : ''}`

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setBusy(true)
    try {
      await api.saveService(service?.id ?? null, {
        ...f,
        required_documents: docs,
        fields: fields.map(x => ({ label: x.label, type: x.type, required: x.required, options: x.type === 'select' ? x.optionsText.split(',').map(o => o.trim()).filter(Boolean) : [] })),
      })
      toast('Service saved')
      onSaved()
    } catch (e) {
      if (e instanceof ApiError) { setErrors(e.fields); toast(e.message, 'error') }
    } finally { setBusy(false) }
  }

  return (
    <Modal title={service ? 'Edit service' : 'Add service'} close={close} wide>
      <form className="space-y-5" onSubmit={submit}>
        <Field label="Service name" error={errors.name}><input className={cls('name')} required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Description" error={errors.description}><textarea className={`${cls('description')} min-h-20`} required value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Processing time" error={errors.processing_time}><input className={cls('processing_time')} required placeholder="e.g. 2–3 business days" value={f.processing_time} onChange={e => setF({ ...f, processing_time: e.target.value })} /></Field>
          <Field label="Type" error={errors.category}>
            <select className={cls('category')} value={f.category} onChange={e => setF({ ...f, category: e.target.value as Category })}>
              <option value="Document">Document request</option><option value="Inquiry">Inquiry</option><option value="Complaint">Complaint</option>
            </select>
          </Field>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Icon</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Icon">
            {ICON_NAMES.map(n => (
              <button key={n} type="button" role="radio" aria-checked={f.icon === n} aria-label={n} onClick={() => setF({ ...f, icon: n })}
                className={`${button} min-h-10 w-10 px-0 ${f.icon === n ? 'bg-teal-50 text-teal-800 ring-2 ring-teal-600' : 'border border-slate-200 text-slate-600'}`}><Icon name={n} /></button>
            ))}
          </div>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Required documents</legend>
          {errors.required_documents && <p role="alert" className="text-xs text-red-700">{errors.required_documents}</p>}
          {docs.map((d, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input aria-label="Document name" className={`${field} min-w-40 flex-1`} placeholder="e.g. Student ID" value={d.name} onChange={e => setDocs(docs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={d.is_mandatory} onChange={e => setDocs(docs.map((x, j) => (j === i ? { ...x, is_mandatory: e.target.checked } : x)))} />Mandatory</label>
              <button type="button" aria-label="Remove document" className={`${button} px-2 text-slate-600`} onClick={() => setDocs(docs.filter((_, j) => j !== i))}><Icon name="trash" className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" className={`${button} border border-slate-200 text-xs`} onClick={() => setDocs([...docs, { name: '', is_mandatory: true }])}><Icon name="plus" className="h-4 w-4" />Add document</button>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Form fields the student must fill in</legend>
          {errors.fields && <p role="alert" className="text-xs text-red-700">{errors.fields}</p>}
          {fields.map((x, i) => (
            <div key={i} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Field label" className={`${field} min-w-40 flex-1`} placeholder="Field label" value={x.label} onChange={e => setFields(fields.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                <select aria-label="Field type" className={`${field} w-32`} value={x.type} onChange={e => setFields(fields.map((y, j) => (j === i ? { ...y, type: e.target.value as 'text' | 'select' } : y)))}>
                  <option value="text">Text</option><option value="select">Dropdown</option>
                </select>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={x.required} onChange={e => setFields(fields.map((y, j) => (j === i ? { ...y, required: e.target.checked } : y)))} />Required</label>
                <button type="button" aria-label="Remove field" className={`${button} px-2 text-slate-600`} onClick={() => setFields(fields.filter((_, j) => j !== i))}><Icon name="trash" className="h-4 w-4" /></button>
              </div>
              {x.type === 'select' && (
                <input aria-label="Dropdown options" className={field} placeholder="Options separated by commas, e.g. English, Arabic" value={x.optionsText} onChange={e => setFields(fields.map((y, j) => (j === i ? { ...y, optionsText: e.target.value } : y)))} />
              )}
            </div>
          ))}
          <button type="button" className={`${button} border border-slate-200 text-xs`} onClick={() => setFields([...fields, { label: '', type: 'text', options: [], required: true, optionsText: '' }])}><Icon name="plus" className="h-4 w-4" />Add field</button>
        </fieldset>

        <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={f.is_available} onChange={e => setF({ ...f, is_available: e.target.checked })} />Available to students</label>
        <button disabled={busy} className={`${primary} w-full`}>{busy ? 'Saving…' : 'Save service'}</button>
      </form>
    </Modal>
  )
}
