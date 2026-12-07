import { API_URL } from './config'
import type {
  Faculty, Notice, RequestDetail, RequestSummary, Service, Stats, Status, User,
} from './types'

const TOKEN_KEY = 'uniserve.token'

export const tokenStore = {
  // sessionStorage: the session ends when the browser tab/window is closed
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY) } catch { return null } },
  set: (t: string) => { try { sessionStorage.setItem(TOKEN_KEY, t) } catch { /* private mode */ } },
  clear: () => { try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ } },
}

export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>
  constructor(status: number, message: string, code = 'error', fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

let onUnauthorized: (message: string) => void = () => {}
export const setUnauthorizedHandler = (fn: (message: string) => void) => { onUnauthorized = fn }

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.', 'network')
  }
  if (!res.ok) {
    let body: { error?: { message?: string; code?: string; fields?: Record<string, string> } } = {}
    try { body = await res.json() } catch { /* not JSON */ }
    const e = body.error
    const err = new ApiError(res.status, e?.message || `Request failed (${res.status})`, e?.code, e?.fields)
    if (res.status === 401 && path !== '/auth/login' && tokenStore.get()) {
      tokenStore.clear()
      onUnauthorized(err.message)
    }
    throw err
  }
  return res
}

async function call<T>(path: string, method = 'GET', json?: unknown): Promise<T> {
  const res = await raw(path, {
    method,
    headers: json !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  })
  return res.json() as Promise<T>
}

const qs = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v) p.set(k, v) })
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const api = {
  login: (email: string, password: string) => call<{ token: string; user: User }>('/auth/login', 'POST', { email, password }),
  logout: () => call<{ ok: boolean }>('/auth/logout', 'POST').catch(() => undefined),
  me: () => call<{ user: User }>('/auth/me'),
  updateMe: (full_name: string, phone: string) => call<{ user: User }>('/auth/me', 'PUT', { full_name, phone }),
  changePassword: (current_password: string, new_password: string) =>
    call<{ token: string; user: User }>('/auth/change-password', 'POST', { current_password, new_password }),

  services: (all = false) => call<{ services: Service[] }>(`/services${all ? '?all=1' : ''}`),
  saveService: (id: number | null, body: unknown) =>
    call<{ service: Service }>(id ? `/services/${id}` : '/services', id ? 'PUT' : 'POST', body),
  setServiceAvailability: (id: number, is_available: boolean) =>
    call<{ service: Service }>(`/services/${id}/availability`, 'PATCH', { is_available }),

  requests: (p: { status?: string; category?: string; q?: string } = {}) =>
    call<{ requests: RequestSummary[] }>(`/requests${qs(p)}`),
  request: (id: number) => call<{ request: RequestDetail }>(`/requests/${id}`),
  createRequest: async (form: FormData) =>
    (await (await raw('/requests', { method: 'POST', body: form })).json()) as { request: RequestDetail },
  updateStatus: (id: number, status: Status, comment: string) =>
    call<{ request: RequestDetail }>(`/requests/${id}/status`, 'PATCH', { status, comment }),
  /** Documents are protected, so they are fetched with the token and saved from a blob. */
  downloadDocument: async (requestId: number, documentId: number, fileName: string) => {
    const res = await raw(`/requests/${requestId}/documents/${documentId}`)
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },

  stats: () => call<Stats>('/stats'),
  notifications: () => call<{ notifications: Notice[]; unread: number }>('/notifications'),
  unreadCount: () => call<{ unread: number }>('/notifications/unread-count'),
  markRead: (id: number) => call<{ ok: boolean }>(`/notifications/${id}/read`, 'PATCH'),
  markAllRead: () => call<{ unread: number }>('/notifications/read-all', 'POST'),

  faculties: () => call<{ faculties: Faculty[] }>('/faculties'),
  users: (p: { q?: string; role?: string } = {}) => call<{ users: User[] }>(`/admin/users${qs(p)}`),
  saveUser: (id: number | null, body: unknown) =>
    call<{ user: User }>(id ? `/admin/users/${id}` : '/admin/users', id ? 'PUT' : 'POST', body),
  setUserActive: (id: number, is_active: boolean) => call<{ user: User }>(`/admin/users/${id}/active`, 'PATCH', { is_active }),
}
