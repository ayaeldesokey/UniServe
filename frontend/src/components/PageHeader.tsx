import type { ReactNode } from 'react'
import { UNIVERSITY } from '@/config'

export function PageHeader({ title, subtitle, accent = false, action }: { title: string; subtitle?: string; accent?: boolean; action?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs text-slate-600"><span className="h-1 w-1 rounded-full bg-teal-600" />{UNIVERSITY.toUpperCase()}</div>
        <h1 className="text-[27px] font-semibold tracking-tight md:text-[30px]">{title}{accent && <span className="text-teal-600">.</span>}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
