import type { Role } from '@/types'

export interface NavItem { icon: string; label: string; path: string }

export const roleLabel = (role: Role) => (role === 'Admin' ? 'Administrator' : role)

export function navFor(role: Role): NavItem[] {
  if (role === 'Student') {
    return [
      { icon: 'grid', label: 'Dashboard', path: 'dashboard' },
      { icon: 'book', label: 'Available Services', path: 'services' },
      { icon: 'file', label: 'My Requests', path: 'requests' },
      { icon: 'bell', label: 'Notifications', path: 'notifications' },
    ]
  }
  if (role === 'Admin') {
    return [
      { icon: 'grid', label: 'Dashboard', path: 'dashboard' },
      { icon: 'users', label: 'User Management', path: 'users' },
      { icon: 'book', label: 'Service Management', path: 'manage-services' },
      { icon: 'file', label: 'All Requests', path: 'requests' },
      { icon: 'chat', label: 'Complaints', path: 'complaints' },
      { icon: 'bell', label: 'Notifications', path: 'notifications' },
    ]
  }
  return [
    { icon: 'grid', label: 'Dashboard', path: 'dashboard' },
    { icon: 'file', label: 'All Requests', path: 'requests' },
    { icon: 'chat', label: 'Complaints', path: 'complaints' },
    { icon: 'clock', label: 'Pending Requests', path: 'requests/pending' },
    { icon: 'search', label: 'Under Review', path: 'requests/under-review' },
    { icon: 'check', label: 'Approved Requests', path: 'requests/approved' },
    { icon: 'close', label: 'Rejected Requests', path: 'requests/rejected' },
    { icon: 'bell', label: 'Notifications', path: 'notifications' },
  ]
}
