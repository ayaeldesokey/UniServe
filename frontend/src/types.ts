export type Role = 'Student' | 'Employee' | 'Admin'
export type Status = 'Pending' | 'Under Review' | 'Approved' | 'Rejected'
export const STATUSES: Status[] = ['Pending', 'Under Review', 'Approved', 'Rejected']
/** Allowed moves - mirrors the backend (Approved / Rejected are final). */
export const TRANSITIONS: Record<Status, Status[]> = {
  Pending: ['Under Review', 'Approved', 'Rejected'],
  'Under Review': ['Approved', 'Rejected'],
  Approved: [],
  Rejected: [],
}

export interface User {
  id: number
  full_name: string
  email: string
  role: Role
  phone: string
  is_active: boolean
  created_at: string
  student_code?: string
  level?: number
  faculty_id?: number
  faculty?: string
  employee_code?: string
  job_title?: string
}

export interface ServiceField { id?: number; label: string; type: 'text' | 'select'; options: string[]; required: boolean }
export interface RequiredDoc { id?: number; name: string; is_mandatory: boolean }
export type Category = 'Document' | 'Inquiry' | 'Complaint'
export interface Service {
  id: number
  name: string
  description: string
  category: Category
  processing_time: string
  icon: string
  is_available: boolean
  required_documents: RequiredDoc[]
  fields: ServiceField[]
}

export interface RequestSummary {
  id: number
  reference_number: string
  status: Status
  service: { id: number; name: string; category: Category }
  student: { id: number; name: string; student_code: string }
  subject: string | null
  last_comment: string
  submitted_at: string
  updated_at: string
}
export interface RequestDetail extends RequestSummary {
  student: RequestSummary['student'] & { email: string; level: number; faculty: string }
  details: string
  fields: { label: string; value: string }[]
  documents: { id: number; file_name: string; requirement: string | null; mime_type: string; size: number; uploaded_at: string }[]
  history: { old_status: Status | null; new_status: Status; comment: string; by: string | null; at: string }[]
}

export interface Notice { id: number; request_id: number | null; title: string; message: string; is_read: boolean; created_at: string }
export interface Stats { total: number; by_status: Record<Status, number>; users?: number; services?: number }
export interface Faculty { id: number; name: string }
