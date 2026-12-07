import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { AuthProvider, useAuth } from './auth'
import { Layout } from './components/Layout'
import { RequestDetailsModal } from './components/RequestDetailsModal'
import { navFor } from './components/nav'
import { useRoute } from './router'
import type { Role } from './types'
import { Spinner } from './ui/Bits'
import { ToastProvider, useToast } from './ui/Toast'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { Notifications } from './pages/Notifications'
import { Profile } from './pages/Profile'

const STATUS_PATHS = ['requests/pending', 'requests/under-review', 'requests/approved', 'requests/rejected']

/** Which pages each role may open (the API enforces the same rules). */
function allowed(role: Role, path: string): boolean {
  if (path === 'dashboard' || path === 'profile' || path === 'notifications' || path === 'requests') return true
  if (role === 'Student') return path === 'services' || /^services\/\d+$/.test(path)
  if (role === 'Employee') return path === 'complaints' || STATUS_PATHS.includes(path)
  return path === 'complaints' || path === 'users' || path === 'manage-services'
}

function Shell() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const { path, params, go } = useRoute()
  const [unread, setUnread] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const [detailId, setDetailId] = useState<number | null>(null)

  const refreshUnread = useCallback(() => { api.unreadCount().then(r => setUnread(r.unread)).catch(() => undefined) }, [])
  const changed = useCallback(() => { setRefreshKey(k => k + 1); refreshUnread() }, [refreshUnread])

  useEffect(() => {
    if (!user) return
    refreshUnread()
    const id = setInterval(refreshUnread, 30000)
    return () => clearInterval(id)
  }, [user, refreshUnread])

  useEffect(() => { if (user && !allowed(user.role, path)) go('dashboard') }, [user, path, go])

  if (!user) return null
  if (!allowed(user.role, path)) return null

  const title =
    path === 'profile' ? 'My Profile'
      : path.startsWith('services/') ? 'Available Services'
        : (navFor(user.role).find(n => n.path === path)?.label ?? 'Requests')

  let page
  if (path === 'dashboard') page = <Dashboard user={user} go={go} openRequest={r => setDetailId(r.id)} refreshKey={refreshKey} />
  else if (path === 'notifications') page = <Notifications openById={setDetailId} onChanged={changed} refreshKey={refreshKey} />
  else if (path === 'profile') page = <Profile user={user} />
  else page = <p className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">This page is added in the next team member&apos;s part of the project.</p>

  return (
    <Layout user={user} path={path} title={title} unread={unread} go={go} onLogout={logout} onHelp={() => toast('The help dialog is added in a later part of the project.')}>
      {page}
      {detailId !== null && <RequestDetailsModal id={detailId} role={user.role} close={() => setDetailId(null)} onChanged={changed} />}
    </Layout>
  )
}

function Gate() {
  const { user, ready } = useAuth()
  if (!ready) return <Spinner label="Loading UniServe…" />
  return user ? <Shell /> : <Login />
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Gate />
      </ToastProvider>
    </AuthProvider>
  )
}
