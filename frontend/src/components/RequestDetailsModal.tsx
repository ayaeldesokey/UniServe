import { useState } from 'react'
import { ApiError, api } from '@/api'
import { fmtDate, fmtDateTime, fmtSize } from '@/format'
import { useLoad } from '@/hooks'
import { TRANSITIONS, type RequestDetail, type Role, type Status } from '@/types'
import { Badge } from '@/ui/Badge'
import { ErrorBox, Field, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { Modal } from '@/ui/Modal'
import { useToast } from '@/ui/Toast'
import { button, field, fieldError, primary } from '@/ui/styles'

function Progress({ status }: { status: Status }) {
  const steps = ['Pending', 'Under Review', status === 'Rejected' ? 'Rejected' : 'Approved']
  const current = status === 'Pending' ? 0 : status === 'Under Review' ? 1 : 2
  return (
    <ol className="mb-6">
      {steps.map((step, i) => {
        const bad = status === 'Rejected' && i === 2
        const done = i < current || (i === 2 && current === 2)
        return (
          <li key={step} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full ${i <= current ? (bad ? 'bg-red-100 text-red-800' : 'bg-teal-100 text-teal-800') : 'bg-slate-100 text-slate-600'}`}>
                <Icon name={bad ? 'close' : done ? 'check' : 'clock'} className="h-4 w-4" />
              </span>
              {i < 2 && <span className="h-7 border-l border-slate-200" />}
            </div>
            <div className="pt-1 text-sm">
              <p className="font-medium">{step === 'Pending' ? 'Request submitted' : step}</p>
              {i === current && <p className="mt-1 text-xs text-slate-600">Current stage</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function RequestDetailsModal({ id, role, close, onChanged }: { id: number; role: Role; close: () => void; onChanged: () => void }) {
  const toast = useToast()
  const { data, error, loading, reload, setData } = useLoad(() => api.request(id).then(r => r.request), [id])
  const [status, setStatus] = useState<Status | ''>('')
  const [comment, setComment] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const save = async (ev: React.FormEvent, req: RequestDetail) => {
    ev.preventDefault()
    if (!status) { setFieldErrors({ status: 'Choose the new status.' }); return }
    if (status === 'Rejected' && !comment.trim()) { setFieldErrors({ comment: 'Please provide a reason for the rejection.' }); return }
    setBusy(true)
    try {
      const r = await api.updateStatus(req.id, status, comment.trim())
      setData(r.request)
      setStatus(''); setComment(''); setFieldErrors({})
      toast(`${req.reference_number} updated to ${status}`)
      onChanged()
    } catch (e) {
      if (e instanceof ApiError) { setFieldErrors(e.fields); toast(e.message, 'error'); if (e.status === 409) reload() }
    } finally { setBusy(false) }
  }

  const download = async (req: RequestDetail, docId: number, name: string) => {
    try { await api.downloadDocument(req.id, docId, name) } catch (e) { toast(e instanceof ApiError ? e.message : 'Download failed.', 'error') }
  }

  return (
    <Modal title="Request details" close={close} wide>
      {loading && !data && <Spinner />}
      {error && !data && <ErrorBox message={error} retry={reload} />}
      {data && (() => {
        const req = data
        const options = TRANSITIONS[req.status]
        const lastComment = [...req.history].reverse().find(h => h.comment && h.old_status !== null)
        return (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600">{req.reference_number}</span>
              <Badge status={req.status} />
            </div>
            <h3 className="text-lg font-semibold">{req.service.name}</h3>
            <p className="mt-2 text-sm text-slate-600">
              {req.student.name} · {req.student.student_code} · {req.student.faculty} · Submitted {fmtDate(req.submitted_at)}
            </p>

            <dl className="my-5 space-y-3 rounded-lg bg-slate-50 p-4 text-sm leading-6">
              {req.fields.map(f => (
                <div key={f.label}><dt className="font-medium">{f.label}</dt><dd className="break-words text-slate-600">{f.value}</dd></div>
              ))}
              <div>
                <dt className="font-medium">{req.service.category === 'Complaint' ? 'Complaint description' : req.service.category === 'Inquiry' ? 'Question' : 'Request details'}</dt>
                <dd className="whitespace-pre-wrap break-words text-slate-600">{req.details}</dd>
              </div>
            </dl>

            <h3 className="mb-4 text-sm font-semibold">Request progress</h3>
            <Progress status={req.status} />

            <h3 className="text-sm font-semibold">Attachments</h3>
            <div className="mb-5 mt-2 space-y-2">
              {req.documents.length === 0 && <p className="text-sm text-slate-600">No documents attached.</p>}
              {req.documents.map(d => (
                <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                  <Icon name="file" className="h-4 w-4 text-teal-700" />
                  <span className="min-w-0 flex-1 break-all">
                    {d.file_name}
                    <span className="block text-xs text-slate-600">{d.requirement} · {fmtSize(d.size)}</span>
                  </span>
                  <button onClick={() => download(req, d.id, d.file_name)} className={`${button} px-2 text-teal-700`}><Icon name="download" className="h-4 w-4" />Download</button>
                </div>
              ))}
            </div>

            {lastComment && (
              <div className="mb-5 rounded-lg bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                <p className="mb-1 font-semibold">Student Affairs update</p>
                {lastComment.comment}
              </div>
            )}

            <h3 className="mb-3 text-sm font-semibold">History</h3>
            <ul className="mb-6 space-y-3 border-l border-slate-200 pl-4 text-sm">
              {[...req.history].reverse().map((h, i) => (
                <li key={i}>
                  <p className="font-medium">{h.new_status}{h.by && <span className="font-normal text-slate-600"> · {h.by}</span>}</p>
                  <p className="text-xs text-slate-600">{fmtDateTime(h.at)}</p>
                  {h.comment && h.old_status !== null && <p className="mt-1 text-slate-600">{h.comment}</p>}
                </li>
              ))}
            </ul>

            {role === 'Employee' && (
              options.length > 0 ? (
                <form onSubmit={e => save(e, req)} className="space-y-4 border-t border-slate-200 pt-5" noValidate>
                  <Field label="Update status" error={fieldErrors.status}>
                    <select className={`${field} ${fieldErrors.status ? fieldError : ''}`} value={status} onChange={e => { setStatus(e.target.value as Status); setFieldErrors({}) }}>
                      <option value="">Select the new status…</option>
                      {options.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                  <Field label="Comment / rejection reason" error={fieldErrors.comment} hint="Required for rejection. Visible to the student.">
                    <textarea className={`${field} min-h-24 ${fieldErrors.comment ? fieldError : ''}`} maxLength={1000} value={comment} onChange={e => setComment(e.target.value)} />
                  </Field>
                  <button disabled={busy} className={`${primary} w-full`}>{busy ? 'Saving…' : 'Save status update'}</button>
                </form>
              ) : (
                <p className="border-t border-slate-200 pt-5 text-sm text-slate-600">This request is {req.status} and can no longer be changed.</p>
              )
            )}
          </>
        )
      })()}
    </Modal>
  )
}
