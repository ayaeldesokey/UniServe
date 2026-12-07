import { useState } from 'react'
import { ApiError, api } from '@/api'
import type { Faculty, Role, User } from '@/types'
import { Field } from '@/ui/Bits'
import { Modal } from '@/ui/Modal'
import { useToast } from '@/ui/Toast'
import { button, field, fieldError, primary } from '@/ui/styles'

const randomPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(10))
  return Array.from(bytes, n => chars[n % chars.length]).join('') + '7!'
}

export function UserModal({ user, faculties, close, onSaved }: { user: User | null; faculties: Faculty[]; close: () => void; onSaved: () => void }) {
  const toast = useToast()
  const editing = user !== null
  const [role, setRole] = useState<Role>(user?.role ?? 'Student')
  const [f, setF] = useState({
    full_name: user?.full_name ?? '', email: user?.email ?? '', password: '',
    student_code: user?.student_code ?? '', level: String(user?.level ?? 1), faculty_id: String(user?.faculty_id ?? faculties[0]?.id ?? ''),
    employee_code: user?.employee_code ?? '', job_title: user?.job_title ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const cls = (k: string) => `${field} ${errors[k] ? fieldError : ''}`

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setBusy(true)
    const body: Record<string, unknown> = { full_name: f.full_name, email: f.email, role, password: f.password || undefined }
    if (role === 'Student') Object.assign(body, { student_code: f.student_code, level: Number(f.level), faculty_id: Number(f.faculty_id) })
    if (role === 'Employee') Object.assign(body, { employee_code: f.employee_code, job_title: f.job_title })
    try {
      await api.saveUser(user?.id ?? null, body)
      toast(`User ${editing ? 'updated' : 'created'} successfully`)
      onSaved()
    } catch (e) {
      if (e instanceof ApiError) { setErrors(e.fields); toast(e.message, 'error') }
    } finally { setBusy(false) }
  }

  return (
    <Modal title={editing ? 'Edit user' : 'Create user'} close={close}>
      <form className="space-y-5" onSubmit={submit}>
        <Field label="Full name" error={errors.full_name}><input className={cls('full_name')} required value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label="Email address" error={errors.email}><input className={cls('email')} type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Role" error={errors.role} hint={editing ? 'The role cannot be changed after the account is created.' : undefined}>
          <select className={cls('role')} value={role} disabled={editing} onChange={e => setRole(e.target.value as Role)}>
            {(['Student', 'Employee', 'Admin'] as Role[]).map(r => <option key={r} value={r}>{r === 'Admin' ? 'Administrator' : r}</option>)}
          </select>
        </Field>

        {role === 'Student' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Student code" error={errors.student_code}><input className={cls('student_code')} required value={f.student_code} onChange={set('student_code')} /></Field>
            <Field label="Academic level" error={errors.level}>
              <select className={cls('level')} value={f.level} onChange={set('level')}>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n}>{n}</option>)}</select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Faculty" error={errors.faculty_id}>
                <select className={cls('faculty_id')} value={f.faculty_id} onChange={set('faculty_id')}>{faculties.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              </Field>
            </div>
          </div>
        )}
        {role === 'Employee' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee code" error={errors.employee_code}><input className={cls('employee_code')} required value={f.employee_code} onChange={set('employee_code')} /></Field>
            <Field label="Job title" error={errors.job_title}><input className={cls('job_title')} required value={f.job_title} onChange={set('job_title')} /></Field>
          </div>
        )}

        <Field label={editing ? 'New password (leave empty to keep the current one)' : 'Initial password'} error={errors.password} hint="At least 8 characters with letters and numbers.">
          <div className="flex gap-2">
            <input className={cls('password')} type="text" autoComplete="off" required={!editing} value={f.password} onChange={set('password')} />
            <button type="button" className={`${button} shrink-0 border border-slate-200`} onClick={() => setF({ ...f, password: randomPassword() })}>Generate</button>
          </div>
        </Field>
        <button disabled={busy} className={`${primary} w-full`}>{busy ? 'Saving…' : 'Save user'}</button>
      </form>
    </Modal>
  )
}
