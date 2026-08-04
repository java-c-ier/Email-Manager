import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { X, KeyRound, Eye, EyeOff, Loader2 } from 'lucide-react'
import ModalOverlay from './ModalOverlay'
import { changePassword } from '../../api/auth'
import { useAuthStore } from '../../store/auth'
import { useToastStore } from '../../store/toast'
import { repeatKey } from '../../utils/input'

const inputCls = 'w-full px-3 py-2 rounded-lg text-xs text-slate-100 outline-none transition-[border-color,box-shadow] pr-9'
const inputStyle = { background: 'var(--navy-700)', border: '1px solid rgba(20,97,210,0.15)' }
const LABEL = 'block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5'

function PasswordField({ label, inputRef, id }: { label: string; inputRef: React.RefObject<HTMLInputElement>; id: string }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type={show ? 'text' : 'password'}
          required
          autoComplete={id === 'cp-current' ? 'current-password' : 'new-password'}
          className={inputCls}
          style={inputStyle}
          onKeyDown={repeatKey}
          onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
          onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setShow(v => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
        >
          {show ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      </div>
    </div>
  )
}

interface Props { onClose: () => void }

export default function ChangePasswordModal({ onClose }: Props) {
  const { isAdmin } = useAuthStore()
  const adminUser = isAdmin()
  const showToast = useToastStore(s => s.show)
  const [formError, setFormError] = useState<string | null>(null)
  const currentRef = useRef<HTMLInputElement>(null)
  const newRef     = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)

  const mut = useMutation({
    mutationFn: () => changePassword(
      adminUser ? '' : (currentRef.current?.value ?? ''),
      newRef.current?.value ?? '',
    ),
    onSuccess: () => {
      showToast('Password updated successfully')
      onClose()
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const newPw   = newRef.current?.value ?? ''
    const confirm = confirmRef.current?.value ?? ''
    if (newPw.length < 6) { setFormError('New password must be at least 6 characters'); return }
    if (newPw !== confirm) { setFormError('New passwords do not match'); return }
    mut.mutate()
  }

  return (
    <ModalOverlay onClose={onClose} maxWidth="max-w-sm">
      {(close) => (
        <div
          className="rounded-2xl p-6 shadow-2xl"
          style={{
            background: 'var(--navy-800)',
            border: '1px solid rgba(20,97,210,0.18)',
            boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(20,97,210,0.12)', border: '1px solid rgba(20,97,210,0.2)' }}
              >
                <KeyRound size={14} style={{ color: 'var(--accent)' }} />
              </div>
              <h3 className="text-sm font-semibold text-white">Change Password</h3>
            </div>
            <button
              onClick={close}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = '')}
            >
              <X size={15} />
            </button>
          </div>

          {/* Error */}
          {formError && (
            <div
              className="mb-4 p-3 rounded-lg text-red-400 text-xs"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Current password — only required for non-admin users */}
            {!adminUser && (
              <PasswordField label="Current password" inputRef={currentRef} id="cp-current" />
            )}
            <PasswordField label="New password" inputRef={newRef} id="cp-new" />
            <PasswordField label="Confirm new password" inputRef={confirmRef} id="cp-confirm" />

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={close}
                className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                style={{ border: '1px solid var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mut.isPending}
                className="flex-1 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 transition-[background,box-shadow]"
                style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.3)' }}
              >
                {mut.isPending
                  ? <span className="flex items-center justify-center gap-1.5"><Loader2 size={12} className="animate-spin" />Saving…</span>
                  : 'Update password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </ModalOverlay>
  )
}
