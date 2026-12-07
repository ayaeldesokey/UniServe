import { useState } from 'react'
import { ApiError, api } from '@/api'
import { PageHeader } from '@/components/PageHeader'
import { UserModal } from '@/components/UserModal'
import { roleLabel } from '@/components/nav'
import { useDebounced, useLoad } from '@/hooks'
import type { Role, User } from '@/types'
import { Empty, ErrorBox, Spinner } from '@/ui/Bits'
import { Icon } from '@/ui/Icon'
import { useToast } from '@/ui/Toast'
import { button, field, primary } from '@/ui/styles'

export function Users({ me }: { me: User }) {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const dq = useDebounced(q)
  const [modal, setModal] = useState<{ user: User | null } | null>(null)
  const { data, error, loading, reload } = useLoad(() => api.users({ q: dq || undefined, role: role || undefined }).then(r => r.users), [dq, role])
  const faculties = useLoad(() => api.faculties().then(r => r.faculties), [])

  const toggle = async (u: User) => {
    try {
      await api.setUserActive(u.id, !u.is_active)
      toast(`${u.full_name} ${u.is_active ? 'deactivated' : 'activated'}`)
      reload()
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Could not update the user.', 'error') }
  }

  return (
    <>
      <PageHeader title="User Management" subtitle="Everything you need, organized in one place." />
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap justify-between gap-3 p-5">
          <div className="flex flex-1 flex-wrap gap-3">
            <input aria-label="Search users" className={`${field} sm:max-w-sm`} placeholder="Search users..." value={q} onChange={e => setQ(e.target.value)} />
            <select aria-label="Filter by role" className={`${field} sm:w-44`} value={role} onChange={e => setRole(e.target.value)}>
              <option value="">All roles</option>
              {(['Student', 'Employee', 'Admin'] as Role[]).map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </select>
          </div>
          <button onClick={() => setModal({ user: null })} disabled={!faculties.data} className={primary}><Icon name="plus" />Create user</button>
        </div>
        {loading && !data && <Spinner />}
        {error && <div className="p-5"><ErrorBox message={error} retry={reload} /></div>}
        {data && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>{['User', 'Role', 'Details', 'Status', 'Actions'].map(h => <th scope="col" className="px-5 py-4 font-medium" key={h}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.map(u => (
                  <tr key={u.id} className="border-t border-slate-100">
                    <td className="px-5 py-4"><p className="font-medium">{u.full_name}</p><p className="mt-1 text-sm text-slate-600">{u.email}</p></td>
                    <td className="px-5 py-4">{roleLabel(u.role)}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {u.role === 'Student' && <>{u.student_code}<br /><span className="text-xs">{u.faculty} · Level {u.level}</span></>}
                      {u.role === 'Employee' && <>{u.employee_code}<br /><span className="text-xs">{u.job_title}</span></>}
                      {u.role === 'Admin' && '—'}
                    </td>
                    <td className="px-5 py-4"><span className={u.is_active ? 'text-teal-700' : 'text-slate-600'}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-5 py-4">
                      <div className="flex">
                        <button className={`${button} px-2 text-teal-700`} onClick={() => setModal({ user: u })}>Edit</button>
                        <button className={`${button} px-2 text-slate-600`} disabled={u.id === me.id && u.is_active} onClick={() => toggle(u)}>{u.is_active ? 'Deactivate' : 'Activate'}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.length === 0 && <Empty>No users match your search.</Empty>}
          </div>
        )}
      </section>
      {modal && faculties.data && (
        <UserModal user={modal.user} faculties={faculties.data} close={() => setModal(null)} onSaved={() => { setModal(null); reload() }} />
      )}
    </>
  )
}
