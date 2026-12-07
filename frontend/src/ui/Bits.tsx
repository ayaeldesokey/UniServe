import type { ReactNode } from 'react'

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-12 text-sm text-slate-600">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-teal-600" />
      {label}
    </div>
  )
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-5 text-sm text-red-800">
      {message}
      {retry && <button onClick={retry} className="ml-3 font-medium underline">Try again</button>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="p-12 text-center text-sm text-slate-600">{children}</div>
}

/** Label + control + inline error message. */
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{label}</span>
      {children}
      {hint && !error && <span className="block text-xs font-normal text-slate-600">{hint}</span>}
      {error && <span role="alert" className="block text-xs font-normal text-red-700">{error}</span>}
    </label>
  )
}
