import { useState } from 'react'
import { ApiError } from '@/api'
import { useAuth } from '@/auth'
import { APP_NAME, SHOW_DEMO, UNIVERSITY } from '@/config'
import { Icon } from '@/ui/Icon'
import { Logo } from '@/ui/Logo'
import { ThemeToggle } from '@/ui/ThemeToggle'
import { button, field, primary } from '@/ui/styles'

const DEMO = [
  { label: 'Student', email: 'alex.johnson@university.edu', password: 'UniServe2025!' },
  { label: 'Employee', email: 's.mitchell@university.edu', password: 'Sarah2025!' },
  { label: 'Administrator', email: 'd.roberts@university.edu', password: 'Daniel2025!' },
]

export function Login() {
  const { login, notice } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { await login(email.trim(), password) }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.') }
    finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-screen overflow-x-hidden bg-[#f6f8fa] font-sans text-[#14243b] lg:grid-cols-2">
      <section className="relative flex flex-col justify-between overflow-hidden bg-[#14243b] p-8 text-white md:p-14">
        <div className="flex items-center gap-3">
          <Logo className="h-11 w-11" />
          <span className="text-3xl font-bold uppercase tracking-widest">{APP_NAME}<span className="text-teal-200">.</span></span>
        </div>
        <div className="relative z-10 py-12 lg:py-24">
          <p className="mb-5 text-xs font-semibold tracking-[.2em] text-teal-200">{UNIVERSITY.toUpperCase()}</p>
          <h1 className="max-w-lg text-4xl font-semibold leading-tight tracking-tight md:text-5xl">Your university.<br />More connected.</h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">A simpler way to request documents, find answers, and move your academic journey forward.</p>
          <div className="mt-10 flex flex-wrap gap-6 text-sm text-slate-300">
            <span className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-teal-200" />Six essential services</span>
            <span className="flex items-center gap-2"><Icon name="clock" className="h-4 w-4 text-teal-200" />Clear progress tracking</span>
          </div>
        </div>
        <p className="text-xs text-slate-300">Student Affairs Service Management System</p>
      </section>

      <section className="relative flex items-center justify-center p-6 md:p-12">
        <ThemeToggle className="absolute right-6 top-5 z-10" />
        <div className="w-full max-w-md">
          <span className="mb-6 inline-flex rounded-xl bg-teal-50 p-3 text-teal-700"><Icon name="shield" className="h-7 w-7" /></span>
          <h2 className="text-3xl font-semibold tracking-tight">Welcome to {APP_NAME}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">Sign in to your university service workspace.</p>

          <form className="mt-8 space-y-5" onSubmit={submit}>
            <label className="block space-y-2 text-sm font-medium">University email
              <input className={field} type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
            </label>
            <label className="block space-y-2 text-sm font-medium">Password
              <input className={field} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            {(error || notice) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error || notice}</p>}
            <button disabled={busy} className={`${primary} w-full`}>{busy ? 'Signing in…' : 'Sign in'}<Icon name="arrow" className="h-4 w-4" /></button>
            <p className="text-center text-xs text-slate-600">Accounts are created by Student Affairs. Contact the office if you cannot sign in.</p>
          </form>

          {SHOW_DEMO && (
            <div className="mt-7 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-semibold">Explore the demo</p>
              <p className="mt-2 text-xs leading-5 text-slate-600">Choose an account to fill the form (development only).</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {DEMO.map(d => (
                  <button key={d.label} type="button" onClick={() => { setEmail(d.email); setPassword(d.password); setError('') }}
                    className={`${button} border border-slate-200 px-3 text-xs hover:bg-teal-50`}>{d.label}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
