import { useState } from 'react'
import { Icon } from './Icon'

const KEY = 'uniserve-theme'

/** Light / dark switch. The choice is remembered in the browser and applied as a `dark` class on <html>. */
export function ThemeToggle({ className = '', size = 'h-10 w-10' }: { className?: string; size?: string }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    try { localStorage.setItem(KEY, next ? 'dark' : 'light') } catch { /* private mode */ }
    setDark(next)
  }
  return (
    <button type="button" onClick={toggle} aria-label="Toggle light and dark mode" title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex ${size} items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${className}`}>
      <Icon name={dark ? 'sun' : 'moon'} className="h-4 w-4" />
    </button>
  )
}
