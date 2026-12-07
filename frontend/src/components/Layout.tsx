import { useState, type ReactNode } from 'react'
import { APP_NAME, UNIVERSITY } from '@/config'
import { academicYear, initials } from '@/format'
import type { User } from '@/types'
import { Icon } from '@/ui/Icon'
import { Logo } from '@/ui/Logo'
import { ThemeToggle } from '@/ui/ThemeToggle'
import { button } from '@/ui/styles'
import { navFor, roleLabel } from './nav'

interface Props {
  user: User
  path: string
  title: string
  unread: number
  go: (to: string) => void
  onLogout: () => void
  onHelp: () => void
  children: ReactNode
}

export function Layout({ user, path, title, unread, go, onLogout, onHelp, children }: Props) {
  const [mobile, setMobile] = useState(false)
  const nav = navFor(user.role)
  const student = user.role === 'Student'
  const admin = user.role === 'Admin'
  const active = (p: string) => path === p || (p === 'services' && path.startsWith('services/'))
  const open = (p: string) => { setMobile(false); go(p) }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f6f8fa] font-sans text-[#14243b]">
      {mobile && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" onClick={() => setMobile(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[246px] flex-col overflow-y-auto border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${mobile ? 'translate-x-0' : '-translate-x-full'}`}>
        <a href="#/dashboard" onClick={e => { e.preventDefault(); open('dashboard') }} className="flex h-[88px] items-center gap-3 px-7">
          <Logo className="h-11 w-11" />
          <span>
            <span className="block text-[21px] font-extrabold uppercase tracking-[.06em]">{APP_NAME}<span className="text-teal-600">.</span></span>
            <span className="block text-[10px] font-semibold tracking-[.19em] text-slate-600">STUDENT AFFAIRS</span>
          </span>
        </a>

        <div className="mx-5 mb-7 mt-3 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-teal-700 shadow-sm">
            <Icon name={admin ? 'shield' : student ? 'book' : 'users'} className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 text-sm font-medium">{roleLabel(user.role)} Portal</span>
          <button aria-label="Sign out" title="Sign out" className={`${button} px-1`} onClick={onLogout}><Icon name="logout" className="h-4 w-4" /></button>
        </div>

        <p className="px-7 text-xs font-medium tracking-[.12em] text-slate-600">WORKSPACE</p>
        <nav className="mt-3 space-y-1 px-4" aria-label="Main">
          {nav.map(item => (
            <button key={item.path} aria-current={active(item.path) ? 'page' : undefined} onClick={() => open(item.path)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-teal-600 ${active(item.path) ? 'bg-[#eaf5f3] text-[#087b75]' : 'text-slate-600 hover:bg-slate-50'}`}>
              <Icon name={item.icon} />
              {item.label}
              {item.path === 'notifications' && unread > 0 && (
                <span className="ml-auto rounded-full bg-teal-600 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">{unread > 99 ? '99+' : unread}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto px-5 pb-5 pt-8">
          <div className="mb-5 rounded-xl bg-[#f5f8fa] p-4">
            <span className="mb-3 inline-flex rounded-lg bg-white p-2 text-teal-700"><Icon name="help" /></span>
            <h3 className="text-sm font-semibold">A little help goes a long way.</h3>
            <p className="mt-2 text-xs leading-5 text-slate-600">Our Student Affairs team is here to support you.</p>
            <button onClick={onHelp} className={`${button} mt-2 w-full border border-slate-200 bg-white text-xs`}>Get in touch<Icon name="arrow" className="h-4 w-4" /></button>
          </div>
          <div className="border-t border-slate-100 pt-3">
            <button onClick={() => open('profile')} className={`${button} w-full justify-start px-2 text-slate-600`}><Icon name="user" />My Profile</button>
            <div className="px-2 pt-2 text-xs text-slate-600">{APP_NAME} v1.0</div>
          </div>
        </div>
      </aside>

      <div className="lg:ml-[246px]">
        <header className="flex h-[88px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 md:px-8">
          <div className="flex items-center gap-3">
            <button className={`${button} px-1 lg:hidden`} aria-label="Open navigation" onClick={() => setMobile(true)}><Icon name="menu" /></button>
            <span className="hidden text-sm text-slate-600 sm:block">{roleLabel(user.role)} Portal</span>
            <Icon name="chevron" className="hidden h-3 w-3 text-slate-600 sm:block" />
            <span className="text-sm font-medium">{title}</span>
          </div>
          <div className="flex items-center gap-4 md:gap-6">
            <ThemeToggle size="h-9 w-9" />
            <span className="hidden items-center gap-2 text-xs text-slate-600 xl:flex"><span className="h-1.5 w-1.5 rounded-full bg-teal-600" />Academic Year {academicYear()}</span>
            <button aria-label={`View notifications${unread ? ` (${unread} unread)` : ''}`} onClick={() => go('notifications')} className={`${button} relative px-2 text-slate-600`}>
              <Icon name="bell" />
              {unread > 0 && <span className="absolute right-3 top-2.5 h-1.5 w-1.5 rounded-full bg-teal-600 ring-2 ring-white" />}
            </button>
            <div className="h-8 border-l border-slate-200" />
            <button onClick={() => go('profile')} className="flex min-h-11 items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-teal-600">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f1e6d9] text-sm font-semibold text-[#76583c]">{initials(user.full_name)}</span>
              <span className="hidden sm:block">
                <span className="block text-sm font-semibold">{user.full_name}</span>
                <span className="block text-xs text-slate-600">{student ? `${user.student_code} · ${user.faculty}` : user.role === 'Employee' ? user.job_title : 'Administrator'}</span>
              </span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-5 md:p-8">
          {children}
          <footer className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-600">
            <span>© {new Date().getFullYear()} {APP_NAME} · {UNIVERSITY}</span>
            <span className="flex items-center gap-1.5"><Icon name="shield" className="h-3.5 w-3.5" />Student-centered. Service-driven.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
