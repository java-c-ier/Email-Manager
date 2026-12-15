import { useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import ModalOverlay from './ModalOverlay'

interface Props {
  title: string
  message: React.ReactNode
  confirmLabel?: string
  /** Resolve to close the dialog; reject (throw) to keep it open and show the error. */
  onConfirm: () => Promise<unknown>
  onClose: () => void
}

/** Destructive-action confirmation dialog in the app's own style (replaces window.confirm). */
export default function ConfirmModal({ title, message, confirmLabel = 'Delete', onConfirm, onClose }: Props) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <ModalOverlay onClose={onClose} maxWidth="max-w-sm">
      {(close) => (
        <div className="rounded-2xl p-6 shadow-2xl"
          style={{ background: 'var(--navy-800)', border: '1px solid rgba(239,68,68,0.25)', boxShadow: '0 32px 80px rgba(0,0,0,0.6)' }}>
          <div className="flex items-start gap-3 mb-4">
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
              <AlertTriangle size={16} className="text-red-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <div className="mt-1.5 text-xs text-slate-400 leading-relaxed break-words">{message}</div>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg text-red-400 text-xs" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>{error}</div>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={close} disabled={pending}
              className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors disabled:opacity-60"
              style={{ border: '1px solid var(--border-subtle)' }}>Cancel</button>
            <button type="button" disabled={pending}
              onClick={async () => {
                setPending(true); setError(null)
                try { await onConfirm(); close() }
                catch (e) { setError((e as Error).message || 'Something went wrong'); setPending(false) }
              }}
              className="flex-1 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 flex items-center justify-center gap-1.5 transition-[background,box-shadow]"
              style={{ background: '#dc2626', boxShadow: '0 4px 12px rgba(220,38,38,0.3)' }}>
              {pending && <Loader2 size={13} className="animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </div>
      )}
    </ModalOverlay>
  )
}
