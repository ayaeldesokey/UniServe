import { useState } from 'react'
import { ApiError, api } from '@/api'
import { useAuth } from '@/auth'
import { PageHeader } from '@/components/PageHeader'
import { roleLabel } from '@/components/nav'
import { initials } from '@/format'
import type { User } from '@/types'
import { Field } from '@/ui/Bits'
import { useToast } from '@/ui/Toast'
import { field, fieldError, primary } from '@/ui/styles'

export function Profile({ user }: { user: User }) {
  const toast = useToast()
  const { setUser, replaceToken } = useAuth()
  const [name, setName] = useState(user.full_name)
  const [phone, setPhone] = useState(user.phone)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({})

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api.updateMe(name.trim(), phone.trim())
      setUser(r.user); setErrors({}); toast('Profile saved')
    } catch (err) { if (err instanceof ApiError) { setErrors(err.fields); toast(err.message, 'error') } }
    finally { setBusy(false) }
  }

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw.next !== pw.confirm) { setPwErrors({ confirm: 'Passwords do not match.' }); return }
    try {
      const r = await api.changePassword(pw.current, pw.next)
      replaceToken(r.token, r.user)
      setPw({ current: '', next: '', confirm: '' }); setPwErrors({}); toast('Password changed')
    } catch (err) { if (err instanceof ApiError) { setPwErrors(err.fields); toast(err.message, 'error') } }
  }

  const id = user.role === 'Student' ? user.student_code : user.role === 'Employee' ? user.employee_code : `ADM-${String(user.id).padStart(4, '0')}`
  return (
    <>
      <PageHeader title="My Profile" subtitle="Everything you need, organized in one place." />
      <form className="max-w-2xl rounded-xl border border-slate-200 bg-white p-7" onSubmit={saveProfile}>
        <div className="mb-7 flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-xl font-semibold text-teal-800">{initials(user.full_name)}</span>
          <div>
            <h2 className="text-lg font-semibold">{user.full_name}</h2>
            <p className="text-sm text-slate-600">{user.role === 'Student' ? `${user.faculty} · Level ${user.level}` : user.role === 'Employee' ? user.job_title : roleLabel(user.role)}</p>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" error={errors.full_name}><input className={`${field} ${errors.full_name ? fieldError : ''}`} required value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Phone number" error={errors.phone}><input className={`${field} ${errors.phone ? fieldError : ''}`} value={phone} onChange={e => setPhone(e.target.value)} /></Field>
          <Field label="University email"><input className={field} disabled value={user.email} /></Field>
          <Field label={user.role === 'Student' ? 'Student code' : 'University ID'}><input className={field} disabled value={id} /></Field>
        </div>
        <button disabled={busy} className={`${primary} mt-6`}>{busy ? 'Saving…' : 'Save changes'}</button>
        <p className="mt-5 text-xs leading-5 text-slate-600">Your e-mail, ID and academic details are managed by the university.</p>
      </form>

      <form className="mt-6 max-w-2xl rounded-xl border border-slate-200 bg-white p-7" onSubmit={savePassword}>
        <h2 className="mb-5 text-base font-semibold">Change password</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Current password" error={pwErrors.current_password}><input className={field} type="password" autoComplete="current-password" required value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New password" error={pwErrors.new_password}><input className={field} type="password" autoComplete="new-password" required value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></Field>
          <Field label="Confirm new password" error={pwErrors.confirm}><input className={field} type="password" autoComplete="new-password" required value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} /></Field>
        </div>
        <p className="mt-3 text-xs text-slate-600">At least 8 characters with letters and numbers. Other devices will be signed out.</p>
        <button className={`${primary} mt-5`}>Update password</button>
      </form>
    </>
  )
}
