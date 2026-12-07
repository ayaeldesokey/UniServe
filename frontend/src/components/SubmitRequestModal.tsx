import { useState } from 'react'
import { ApiError, api } from '@/api'
import { MAX_FILE_MB } from '@/config'
import { fmtSize } from '@/format'
import type { RequestDetail, Service, User } from '@/types'
import { Field } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { Modal } from '@/ui/Modal'
import { useToast } from '@/ui/Toast'
import { button, field, fieldError, primary } from '@/ui/styles'

const OK_EXT = ['.pdf', '.jpg', '.jpeg', '.png']
const MAX_BYTES = MAX_FILE_MB * 1024 * 1024

function fileProblem(f: File): string {
  const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase()
  if (!OK_EXT.includes(ext)) return 'Only PDF, JPG or PNG files are allowed.'
  if (f.size > MAX_BYTES) return `File is larger than ${MAX_FILE_MB} MB.`
  if (f.size === 0) return 'The file is empty.'
  return ''
}

function FilePicker({ label, mandatory, file, error, onPick }: {
  label: string; mandatory: boolean; file: File | null; error?: string; onPick: (f: File | null) => void
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label} <span className="text-xs font-normal text-slate-600">{mandatory ? '(required)' : '(optional)'}</span></p>
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <Icon name="file" className="h-4 w-4 text-teal-700" />
          <span className="min-w-0 flex-1 break-all">{file.name} <span className="text-xs text-slate-600">· {fmtSize(file.size)}</span></span>
          <button type="button" onClick={() => onPick(null)} className={`${button} min-h-8 px-2 text-slate-600`} aria-label={`Remove ${file.name}`}><Icon name="close" className="h-4 w-4" /></button>
        </div>
      ) : (
        <label className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed bg-slate-50 p-4 text-center focus-within:ring-2 focus-within:ring-teal-500 ${error ? 'border-red-400' : 'border-slate-300'}`}>
          <Icon name="upload" className="h-6 w-6 text-teal-700" />
          <span className="text-sm font-medium text-teal-800">Select file</span>
          <span className="text-xs text-slate-600">PDF, JPG or PNG · up to {MAX_FILE_MB} MB</span>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" aria-label={label}
            onChange={e => { onPick(e.target.files?.[0] ?? null); e.target.value = '' }} />
        </label>
      )}
      {error && <p role="alert" className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  )
}

export function SubmitRequestModal({ service, user, close, onDone }: {
  service: Service; user: User; close: () => void; onDone: (r: RequestDetail) => void
}) {
  const toast = useToast()
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(service.fields.map(f => [f.label, f.type === 'select' ? '' : ''])))
  const [details, setDetails] = useState('')
  const [docs, setDocs] = useState<Record<number, File | null>>({})
  const [extras, setExtras] = useState<File[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const isComplaint = service.category === 'Complaint'
  const isInquiry = service.category === 'Inquiry'
  const detailsLabel = isComplaint ? 'Complaint description' : isInquiry ? 'Your question' : 'Request details / purpose'

  const validate = () => {
    const e: Record<string, string> = {}
    for (const f of service.fields) {
      const v = values[f.label]?.trim()
      if (!v && f.required) e[`field:${f.label}`] = 'This field is required.'
      else if (v && v.length > 160) e[`field:${f.label}`] = 'Must be at most 160 characters.'
    }
    if (details.trim().length < 10) e.details = 'Please write at least 10 characters.'
    if (details.length > 3000) e.details = 'Please keep this under 3000 characters.'
    for (const d of service.required_documents) {
      const f = docs[d.id!]
      if (!f && d.is_mandatory) e[`doc_${d.id}`] = `${d.name} is required.`
      else if (f && fileProblem(f)) e[`doc_${d.id}`] = fileProblem(f)
    }
    extras.forEach(f => { if (fileProblem(f)) e.extra = `${f.name}: ${fileProblem(f)}` })
    return e
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (busy) return
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) { toast('Please correct the highlighted fields.', 'error'); return }
    const form = new FormData()
    form.append('service_id', String(service.id))
    form.append('details', details.trim())
    form.append('fields', JSON.stringify(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]))))
    service.required_documents.forEach(d => { const f = docs[d.id!]; if (f) form.append(`doc_${d.id}`, f) })
    extras.forEach(f => form.append('extra', f))
    setBusy(true)
    try {
      const r = await api.createRequest(form)
      onDone(r.request)
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields)
        toast(err.message, 'error')
      } else toast('Something went wrong.', 'error')
    } finally { setBusy(false) }
  }

  const err = (k: string) => errors[k]
  return (
    <Modal title={service.name} close={close} wide>
      <form className="space-y-5" onSubmit={submit} noValidate>
        <p className="text-sm leading-6 text-slate-600">Complete this service form to receive your unique tracking reference.</p>
        <div className="rounded-lg bg-slate-50 p-4 text-sm">
          <p className="font-semibold">{user.full_name}</p>
          <p className="mt-1 break-all text-slate-600">{user.email} · {user.student_code} · {user.faculty}</p>
        </div>

        {service.fields.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {service.fields.map(f => {
              const k = `field:${f.label}`
              const cls = `${field} ${err(k) ? fieldError : ''}`
              return (
                <Field key={f.label} label={f.label + (f.required ? '' : ' (optional)')} error={err(k)}>
                  {f.type === 'select' ? (
                    <select className={cls} value={values[f.label]} onChange={e => setValues({ ...values, [f.label]: e.target.value })}>
                      <option value="">Select…</option>
                      {f.options.map(o => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input className={cls} maxLength={160} value={values[f.label]} onChange={e => setValues({ ...values, [f.label]: e.target.value })} />
                  )}
                </Field>
              )
            })}
          </div>
        )}

        <Field label={detailsLabel} error={err('details')}>
          <textarea className={`${field} min-h-28 ${err('details') ? fieldError : ''}`} maxLength={3000} value={details}
            onChange={e => setDetails(e.target.value)} placeholder="Please provide at least 10 characters..." />
        </Field>

        <div className="space-y-4">
          <p className="text-sm font-medium">Supporting documents</p>
          {service.required_documents.length === 0 && <p className="text-xs text-slate-600">No mandatory attachments for this service. Supporting evidence is optional.</p>}
          {service.required_documents.map(d => (
            <FilePicker key={d.id} label={d.name} mandatory={d.is_mandatory} file={docs[d.id!] ?? null} error={err(`doc_${d.id}`)}
              onPick={f => setDocs({ ...docs, [d.id!]: f })} />
          ))}
          <div>
            <p className="mb-2 text-sm font-medium">Additional documents <span className="text-xs font-normal text-slate-600">(optional)</span></p>
            {extras.map((f, i) => (
              <div key={i} className="mb-2 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                <Icon name="file" className="h-4 w-4 text-teal-700" />
                <span className="min-w-0 flex-1 break-all">{f.name} <span className="text-xs text-slate-600">· {fmtSize(f.size)}</span></span>
                <button type="button" onClick={() => setExtras(extras.filter((_, j) => j !== i))} className={`${button} min-h-8 px-2 text-slate-600`} aria-label={`Remove ${f.name}`}><Icon name="close" className="h-4 w-4" /></button>
              </div>
            ))}
            <label className={`${button} cursor-pointer border border-slate-200 bg-white text-xs hover:bg-slate-50 focus-within:ring-2 focus-within:ring-teal-500`}>
              <Icon name="plus" className="h-4 w-4" />Add file
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" aria-label="Add additional documents"
                onChange={e => { setExtras([...extras, ...Array.from(e.target.files ?? [])].slice(0, 5)); e.target.value = '' }} />
            </label>
            {err('extra') && <p role="alert" className="mt-1.5 text-xs text-red-700">{err('extra')}</p>}
          </div>
        </div>

        <button disabled={busy} className={`${primary} w-full`}>{busy ? 'Submitting…' : 'Submit request'}<Icon name="arrow" className="h-4 w-4" /></button>
        <p className="text-center text-xs text-slate-600">Your documents are stored securely and visible only to you and Student Affairs staff.</p>
      </form>
    </Modal>
  )
}
