import type { ReactNode } from 'react'
import { useEffect } from 'react'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

// A bottom sheet: dim the backdrop, slide content up from the bottom, keep it
// within the 430px content column. Escape and backdrop tap close it.
export function Sheet({ open, onClose, title, children }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <div className="glass-2 absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-[430px] overflow-y-auto rounded-b-none rounded-t-3xl border-b-0">
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-white/15" aria-hidden />
        <div className="sticky top-0 flex items-center justify-between px-4 pb-2 pt-3">
          <h2 className="text-base font-semibold text-text">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-neutral glass"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="px-4 pb-8">{children}</div>
      </div>
    </div>
  )
}
