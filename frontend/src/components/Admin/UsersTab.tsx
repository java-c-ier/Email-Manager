import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminListUsers, adminCreateUser, adminUpdateUser, adminDeleteUser } from '../../api/admin'
import type { User, UpdateUserRequest } from '../../types'
import { Plus, Pencil, Trash2, Loader2, X, KeyRound, Eye, EyeOff } from 'lucide-react'
import CustomSelect from '../ui/CustomSelect'
import ModalOverlay from '../ui/ModalOverlay'
import { useAuthStore } from '../../store/auth'
import { useToastStore } from '../../store/toast'
import { repeatKey } from '../../utils/input'

const inputCls = 'w-full px-3 py-2 rounded-lg text-xs text-slate-100 outline-none transition-[border-color,box-shadow]'
const inputStyle = { background: 'var(--navy-700)', border: '1px solid rgba(20,97,210,0.15)' }
const LABEL = 'block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5'
const FIELD_LABELS: Record<string, string> = { username: 'Username', fullName: 'Full Name', email: 'Email', password: 'Password' }

function ModalShell({ title, onSubmit, isPending, submitLabel, children, formError, onClose }: {
  title: string; onSubmit: (e: React.FormEvent) => void; isPending: boolean
  submitLabel: string; children: React.ReactNode; formError: string | null; onClose: () => void
}) {
  return (
    <ModalOverlay onClose={onClose} maxWidth="max-w-sm">
      {(close) => (
        <div className="rounded-2xl p-6 shadow-2xl" style={{ background: 'var(--navy-800)', border: '1px solid rgba(20,97,210,0.18)', boxShadow: '0 32px 80px rgba(0,0,0,0.6)' }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            <button onClick={close} className="p-1 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = '')}><X size={15} /></button>
          </div>
          {formError && (
            <div className="mb-4 p-3 rounded-lg text-red-400 text-xs" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>{formError}</div>
          )}
          <form onSubmit={onSubmit} className="space-y-3">
            {children}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={close}
                className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                style={{ border: '1px solid var(--border-subtle)' }}>Cancel</button>
              <button type="submit" disabled={isPending}
                className="flex-1 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 transition-[background,box-shadow]"
                style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.3)' }}>
                {isPending ? 'Saving…' : submitLabel}
              </button>
            </div>
          </form>
        </div>
      )}
    </ModalOverlay>
  )
}

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const qc = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const [role, setRole] = useState('User')
  const refs = {
    username: useRef<HTMLInputElement>(null),
    fullName: useRef<HTMLInputElement>(null),
    email:    useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  }

  const mut = useMutation({
    mutationFn: adminCreateUser,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); onCreated() },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null)
    mut.mutate({
      username: refs.username.current?.value ?? '',
      fullName: refs.fullName.current?.value ?? '',
      email:    refs.email.current?.value ?? '',
      password: refs.password.current?.value ?? '',
      role,
    })
  }

  return (
    <ModalShell title="Create User" onSubmit={handleSubmit}
      isPending={mut.isPending} submitLabel="Create" formError={formError} onClose={onClose}>
      {(['username', 'fullName', 'email', 'password'] as const).map(f => (
        <div key={f}>
          <label className={LABEL}>{FIELD_LABELS[f]}</label>
          <input
            ref={refs[f]}
            type={f === 'password' ? 'password' : 'text'}
            required
            autoComplete={f === 'password' ? 'new-password' : 'off'}
            className={inputCls}
            style={inputStyle}
            onKeyDown={repeatKey}
            onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }} />
        </div>
      ))}
      <div>
        <label className={LABEL}>Role</label>
        <CustomSelect value={role} onChange={setRole}
          options={[{ value: 'User', label: 'User' }, { value: 'Admin', label: 'Admin' }]} />
      </div>
    </ModalShell>
  )
}

function EditUserModal({ user, users, onClose, onSaved }: { user: User; users: User[]; onClose: () => void; onSaved: () => void }) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.show)
  const currentUsername = useAuthStore((s) => s.username)
  const [formError, setFormError] = useState<string | null>(null)
  const [role, setRole] = useState(user.role || 'User')
  const [status, setStatus] = useState(user.status || 'ACTIVE')
  const refs = {
    fullName: useRef<HTMLInputElement>(null),
    email:    useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  }

  const isSelf = user.username === currentUsername
  const isOnlyAdmin = isSelf && users.filter(u => u.role?.toLowerCase() === 'admin').length <= 1

  const mut = useMutation({
    mutationFn: (req: UpdateUserRequest) => adminUpdateUser(user.id, req),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); onSaved() },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null)
    if (isOnlyAdmin && status === 'INACTIVE') { showToast('Cannot deactivate the only admin account.'); return }
    const req: UpdateUserRequest = { role, status }
    const fullName = refs.fullName.current?.value; if (fullName) req.fullName = fullName
    const email    = refs.email.current?.value;    if (email)    req.email    = email
    const password = refs.password.current?.value; if (password) req.password = password
    mut.mutate(req)
  }

  return (
    <ModalShell title={`Edit — ${user.username}`} onSubmit={handleSubmit}
      isPending={mut.isPending} submitLabel="Save" formError={formError} onClose={onClose}>
      {(['fullName', 'email', 'password'] as const).map(f => (
        <div key={f}>
          <label className={LABEL}>{f === 'password' ? 'New Password (leave blank to keep)' : FIELD_LABELS[f]}</label>
          <input
            ref={refs[f]}
            type={f === 'password' ? 'password' : 'text'}
            defaultValue={f !== 'password' ? (user as unknown as Record<string, string>)[f] ?? '' : ''}
            autoComplete={f === 'password' ? 'new-password' : 'off'}
            className={inputCls}
            style={inputStyle}
            onKeyDown={repeatKey}
            onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }} />
        </div>
      ))}
      <div className="flex gap-3">
        <div className="flex-1">
          <label className={LABEL}>Role</label>
          <CustomSelect value={role} onChange={(v) => setRole(v as 'Admin' | 'User')}
            options={[{ value: 'User', label: 'User' }, { value: 'Admin', label: 'Admin' }]} />
        </div>
        <div className="flex-1">
          <label className={LABEL}>Status</label>
          <CustomSelect value={status} onChange={setStatus}
            options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
        </div>
      </div>
    </ModalShell>
  )
}

function ResetPasswordModal({ user, onClose }: { user: User; onClose: () => void }) {
  const qc = useQueryClient()
  const showToast = useToastStore(s => s.show)
  const [formError, setFormError] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const newRef     = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)

  const mut = useMutation({
    mutationFn: (req: UpdateUserRequest) => adminUpdateUser(user.id, req),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); showToast(`Password reset for ${user.username}`); onClose() },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null)
    const newPw   = newRef.current?.value ?? ''
    const confirm = confirmRef.current?.value ?? ''
    if (newPw.length < 6) { setFormError('Password must be at least 6 characters'); return }
    if (newPw !== confirm) { setFormError('Passwords do not match'); return }
    mut.mutate({ password: newPw })
  }

  return (
    <ModalOverlay onClose={onClose} maxWidth="max-w-sm">
      {(close) => (
        <div className="rounded-2xl p-6 shadow-2xl" style={{ background: 'var(--navy-800)', border: '1px solid rgba(20,97,210,0.18)', boxShadow: '0 32px 80px rgba(0,0,0,0.6)' }}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(20,97,210,0.12)', border: '1px solid rgba(20,97,210,0.2)' }}>
                <KeyRound size={14} style={{ color: 'var(--accent)' }} />
              </div>
              <h3 className="text-sm font-semibold text-white">Reset Password</h3>
            </div>
            <button onClick={close} className="p-1 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = '')}><X size={15} /></button>
          </div>
          <p className="text-[11px] text-slate-500 mb-5 pl-9">
            Setting new password for <span className="text-slate-300 font-medium">{user.username}</span>
          </p>
          {formError && (
            <div className="mb-4 p-3 rounded-lg text-red-400 text-xs" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>{formError}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className={LABEL}>New password</label>
              <div className="relative">
                <input ref={newRef} type={showNew ? 'text' : 'password'} required autoComplete="new-password"
                  className={inputCls + ' pr-9'} style={inputStyle} onKeyDown={repeatKey}
                  onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }} />
                <button type="button" tabIndex={-1} onClick={() => setShowNew(v => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors">
                  {showNew ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </div>
            <div>
              <label className={LABEL}>Confirm new password</label>
              <div className="relative">
                <input ref={confirmRef} type={showConfirm ? 'text' : 'password'} required autoComplete="new-password"
                  className={inputCls + ' pr-9'} style={inputStyle} onKeyDown={repeatKey}
                  onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }} />
                <button type="button" tabIndex={-1} onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors">
                  {showConfirm ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={close}
                className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                style={{ border: '1px solid var(--border-subtle)' }}>Cancel</button>
              <button type="submit" disabled={mut.isPending}
                className="flex-1 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 transition-[background,box-shadow]"
                style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.3)' }}>
                {mut.isPending ? <span className="flex items-center justify-center gap-1.5"><Loader2 size={12} className="animate-spin" />Saving…</span> : 'Reset password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </ModalOverlay>
  )
}

export default function UsersTab() {
  const qc = useQueryClient()
  const currentUsername = useAuthStore((s) => s.username)
  const [modal, setModal] = useState<'create' | { edit: User } | { resetPw: User } | null>(null)

  const { data: rawUsers = [], isLoading } = useQuery({ queryKey: ['admin-users'], queryFn: adminListUsers })
  const users = [...rawUsers].sort((a, b) => {
    if (a.username === currentUsername) return -1
    if (b.username === currentUsername) return 1
    return 0
  })

  const deleteMut = useMutation({
    mutationFn: adminDeleteUser,
    onMutate: (id) => {
      qc.setQueryData<User[]>(['admin-users'], (old) => old?.filter(u => u.id !== id) ?? [])
    },
    onError: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Users</h2>
          <p className="text-xs text-slate-500 mt-0.5">Manage system users</p>
        </div>
        <button onClick={() => setModal('create')}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-all"
          style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.35)' }}>
          <Plus size={14} /> Add user
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin text-[#1461d2]" /></div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--table-border)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: 'var(--navy-700)', borderBottom: '1px solid var(--table-border)' }}>
                {['Username', 'Full Name', 'Email', 'Role', 'Status', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-slate-500 font-semibold uppercase tracking-wider text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={u.id}
                  style={{ borderBottom: '1px solid var(--table-border)', background: i % 2 === 0 ? 'var(--table-row-alt)' : 'transparent' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(20,97,210,0.06)')}
                  onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? 'var(--table-row-alt)' : 'transparent')}
                >
                  <td className="px-4 py-3 text-slate-200 font-medium">{u.username}</td>
                  <td className="px-4 py-3 text-slate-300">{u.fullName}</td>
                  <td className="px-4 py-3 text-slate-400">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={
                      u.role?.toLowerCase() === 'admin'
                        ? { background: 'var(--accent)', color: '#fff', border: '1px solid #1461d2' }
                        : { background: 'var(--navy-700)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }
                    }>{u.role}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={
                      u.status === 'ACTIVE'
                        ? { background: 'var(--status-active-bg)', color: 'var(--status-active-color)', border: '1px solid var(--status-active-border)' }
                        : { background: 'var(--status-inactive-bg)', color: 'var(--status-inactive-color)', border: '1px solid var(--status-inactive-border)' }
                    }>{u.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 justify-end">
                      <button onClick={() => setModal({ edit: u })} className="p-1.5 rounded-lg text-slate-500 transition-colors"
                        title="Edit user"
                        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)' }}
                        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = '' }}><Pencil size={13} /></button>
                      <button onClick={() => setModal({ resetPw: u })} className="p-1.5 rounded-lg text-slate-500 transition-colors"
                        title="Reset password"
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,97,210,0.08)'; e.currentTarget.style.color = 'var(--accent)' }}
                        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = '' }}><KeyRound size={13} /></button>
                      {u.username !== currentUsername
                        ? <button onClick={() => deleteMut.mutate(u.id)} className="p-1.5 rounded-lg text-slate-500 transition-colors"
                            title="Delete user"
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; e.currentTarget.style.color = '#f87171' }}
                            onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = '' }}><Trash2 size={13} /></button>
                        : <span className="p-1.5 w-[28px] inline-block" />
                      }
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-600 text-xs">No users found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {modal === 'create' && (
        <CreateUserModal onClose={() => setModal(null)} onCreated={() => setModal(null)} />
      )}

      {modal && typeof modal === 'object' && 'edit' in modal && (
        <EditUserModal user={modal.edit} users={users} onClose={() => setModal(null)} onSaved={() => setModal(null)} />
      )}

      {modal && typeof modal === 'object' && 'resetPw' in modal && (
        <ResetPasswordModal user={modal.resetPw} onClose={() => setModal(null)} />
      )}
    </div>
  )
}
