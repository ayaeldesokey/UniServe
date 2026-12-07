import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'
import { button } from './styles'

/** Accessible dialog: focus trap, Escape to close, click outside to close. */
export function Modal({ title, children, close, wide = false }: { title: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const onClose = useRef(close)
  onClose.current = close

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose.current()
      if (event.key === 'Tab') {
        const items = ref.current?.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex="0"]')
        if (!items?.length) return
        const first = items[0], last = items[items.length - 1]
        if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = ''; previous?.focus() }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14243b]/50 p-4 backdrop-blur-sm"
      onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="modal-title"
        className={`max-h-[90vh] w-full ${wide ? 'max-w-2xl' : 'max-w-xl'} overflow-y-auto rounded-2xl bg-white p-7 shadow-2xl outline-none`}>
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id="modal-title" className="text-xl font-semibold">{title}</h2>
          <button onClick={close} className={`${button} px-2`} aria-label="Close dialog"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}
