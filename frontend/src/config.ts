export const APP_NAME = 'UniServe'
export const UNIVERSITY = (import.meta.env.VITE_UNIVERSITY_NAME as string | undefined) || 'Northbridge University'
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || '/api'
export const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO === 'true'   // hidden by default
export const MAX_FILE_MB = 5
