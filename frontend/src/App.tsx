import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { AuthProvider, useAuth } from './auth'
import { HelpModal } from './components/HelpModal'
import { Layout } from './components/Layout'
import { RequestDetailsModal } from './components/RequestDetailsModal'
import { SubmitRequestModal } from './components/SubmitRequestModal'
import { navFor } from './components/nav'
import { useRoute } from './router'
import type { RequestDetail, Role, Service } from './types'
import { Spinner } from './ui/Bits'
import { ToastProvider, useToast } from './ui/Toast'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { ManageServices } from './pages/ManageServices'
import { Notifications } from './pages/Notifications'
import { Profile } from './pages/Profile'
import { Requests, requestsTitle } from './pages/Requests'
import { ServiceDetail, Services } from './pages/Services'
import { Users } from './pages/Users'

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
  const [submitFor, setSubmitFor] = useState<Service | null>(null)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [help, setHelp] = useState(false)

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
  const student = user.role === 'Student'

  const title =
    path === 'profile' ? 'My Profile'
      : path.startsWith('services/') ? 'Available Services'
        : (navFor(user.role).find(n => n.path === path)?.label ?? requestsTitle(path, user.role))

  const startInquiry = async () => {
    setHelp(false)
    try {
      const s = (await api.services()).services.find(x => x.category === 'Inquiry')
      if (s) setSubmitFor(s); else go('services')
    } catch { toast('Could not load services.', 'error') }
  }
  const newRequest = () => go('services')
  const onSubmitted = (r: RequestDetail) => {
    setSubmitFor(null)
    toast(`Request submitted successfully · ${r.reference_number}`)
    changed()
    go('requests')
  }

  let page
  if (path === 'dashboard') page = <Dashboard user={user} go={go} openRequest={r => setDetailId(r.id)} refreshKey={refreshKey} />
  else if (path === 'services') page = <Services go={go} />
  else if (/^services\/\d+$/.test(path)) page = <ServiceDetail id={Number(path.split('/')[1])} go={go} onStart={setSubmitFor} />
  else if (path === 'requests' || path === 'complaints' || STATUS_PATHS.includes(path))
    page = <Requests key={`${path}?${params.get('status') ?? ''}`} user={user} path={path} initialStatus={params.get('status') ?? ''} openRequest={r => setDetailId(r.id)} onNew={newRequest} refreshKey={refreshKey} />
  else if (path === 'notifications') page = <Notifications openById={setDetailId} onChanged={changed} refreshKey={refreshKey} />
  else if (path === 'profile') page = <Profile user={user} />
  else if (path === 'users') page = <Users me={user} />
  else if (path === 'manage-services') page = <ManageServices />
  else page = null

  return (
    <Layout user={user} path={path} title={title} unread={unread} go={go} onLogout={logout} onHelp={() => setHelp(true)}>
      {page}
      {submitFor && student && <SubmitRequestModal service={submitFor} user={user} close={() => setSubmitFor(null)} onDone={onSubmitted} />}
      {detailId !== null && <RequestDetailsModal id={detailId} role={user.role} close={() => setDetailId(null)} onChanged={changed} />}
      {help && <HelpModal close={() => setHelp(false)} student={student} onInquiry={startInquiry} />}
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
