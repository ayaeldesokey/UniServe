import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

type Kind = 'success' | 'error'
const Ctx = createContext<(message: string, kind?: Kind) => void>(() => {})
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: Kind } | null>(null)
  const show = useCallback((message: string, kind: Kind = 'success') => setToast({ message, kind }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(id)
  }, [toast])
  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <div role="status" className={`fixed bottom-6 right-6 z-[60] flex max-w-[90vw] items-center gap-3 rounded-xl px-5 py-4 text-sm text-white shadow-xl ${toast.kind === 'error' ? 'bg-red-700' : 'bg-[#14243b]'}`}>
          <Icon name={toast.kind === 'error' ? 'close' : 'check'} className={`h-5 w-5 ${toast.kind === 'error' ? 'text-red-100' : 'text-teal-200'}`} />
          {toast.message}
        </div>
      )}
    </Ctx.Provider>
  )
}
