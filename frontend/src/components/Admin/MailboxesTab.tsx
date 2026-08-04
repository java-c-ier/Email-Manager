import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminListMailboxes, adminCreateMailbox, adminUpdateMailbox, adminDeleteMailbox } from '../../api/admin'
import type { MailboxConfig, MailboxConfigRequest, MailboxProvider } from '../../types'
import { Plus, Pencil, Trash2, Loader2, X } from 'lucide-react'
import CustomSelect from '../ui/CustomSelect'
import { repeatKey } from '../../utils/input'

const PROVIDER_LABEL: Record<MailboxProvider, string> = { AZURE: 'Azure (Microsoft 365)', GMAIL: 'Gmail (Google)' }
const LABEL = 'block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5'
const inputCls = 'w-full px-3 py-2 rounded-lg text-xs text-slate-100 outline-none transition-[border-color,box-shadow]'
const inputStyle = { background: 'var(--navy-700)', border: '1px solid rgba(20,97,210,0.15)' }
const focusInput = (e: React.FocusEvent<HTMLInputElement>) => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }
const blurInput  = (e: React.FocusEvent<HTMLInputElement>) => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }
const inputProps = { className: inputCls, style: inputStyle, onFocus: focusInput, onBlur: blurInput, onKeyDown: repeatKey } as const

function MailboxModal({ initial, isEdit, onClose, onSaved }: {
  initial: MailboxConfigRequest & { __id?: string }; isEdit: boolean; onClose: () => void; onSaved: () => void
}) {
  const qc = useQueryClient()
  const [provider, setProvider] = useState<MailboxProvider>(initial.provider as MailboxProvider)
  const [status, setStatus] = useState(initial.status ?? 'ACTIVE')
  const [formError, setFormError] = useState<string | null>(null)
  const isGmail = provider === 'GMAIL'

  const refs = {
    mailboxEmail: useRef<HTMLInputElement>(null),
    clientId:     useRef<HTMLInputElement>(null),
    clientSecret: useRef<HTMLInputElement>(null),
    tenantId:     useRef<HTMLInputElement>(null),
  }

  const createMut = useMutation({
    mutationFn: adminCreateMailbox,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-mailboxes'] }); onSaved() },
    onError: (e: Error) => setFormError(e.message),
  })
  const updateMut = useMutation({
    mutationFn: ({ id, req }: { id: string; req: MailboxConfigRequest }) => adminUpdateMailbox(id, req),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-mailboxes'] }); onSaved() },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null)
    const req: MailboxConfigRequest = {
      provider,
      mailboxEmail: refs.mailboxEmail.current?.value ?? '',
      clientId:     refs.clientId.current?.value ?? '',
      clientSecret: refs.clientSecret.current?.value ?? '',
      tenantId:     refs.tenantId.current?.value ?? '',
      status,
    }
    if (isEdit) {
      updateMut.mutate({ id: initial.__id ?? '', req })
    } else {
      createMut.mutate(req)
    }
  }

  const isPending = createMut.isPending || updateMut.isPending

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: 'rgba(0,0,0,0.75)' }}>
      <div className="w-full max-w-md rounded-2xl p-6 shadow-2xl"
        style={{ background: 'var(--navy-800)', border: '1px solid rgba(20,97,210,0.18)', boxShadow: '0 32px 80px rgba(0,0,0,0.6)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-semibold text-white">{isEdit ? 'Edit Mailbox' : 'Add Mailbox'}</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = '')}><X size={15} /></button>
        </div>

        {formError && (
          <div className="mb-4 p-3 rounded-lg text-red-400 text-xs" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>{formError}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3" autoComplete="off">
          <div>
            <label className={LABEL}>Provider</label>
            {isEdit ? (
              <div className="w-full px-3 py-2 rounded-lg text-xs text-center" style={{ background: 'rgba(20,97,210,0.1)', border: '1px solid rgba(20,97,210,0.25)', color: 'var(--accent)' }}>
                {PROVIDER_LABEL[provider]}
              </div>
            ) : (
              <div className="flex gap-2">
                {(['AZURE', 'GMAIL'] as MailboxProvider[]).map(p => (
                  <button key={p} type="button" onClick={() => setProvider(p)}
                    className="flex-1 py-2 rounded-lg text-xs font-medium transition-all"
                    style={provider === p
                      ? { background: 'rgba(20,97,210,0.15)', border: '1px solid rgba(20,97,210,0.35)', color: 'var(--badge-blue)' }
                      : { background: 'var(--navy-700)', border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }
                    }>{PROVIDER_LABEL[p]}</button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className={LABEL}>Mailbox Email</label>
            <input ref={refs.mailboxEmail} type="email" required defaultValue={initial.mailboxEmail} autoComplete="off" {...inputProps} />
          </div>

          {!isGmail && (
            <div>
              <label className={LABEL}>Client ID</label>
              <input ref={refs.clientId} type="text" defaultValue={initial.clientId} autoComplete="off" {...inputProps} />
            </div>
          )}

          <div>
            <label className={LABEL}>{isGmail ? 'App Password' : 'Client Secret'}</label>
            <input ref={refs.clientSecret} type="text" required={!isEdit} defaultValue={initial.clientSecret} autoComplete="new-password" {...inputProps} />
            {isGmail && !isEdit && (
              <p className="mt-1 text-[10px] text-slate-600">Generate in Google Account → Security → App Passwords</p>
            )}
          </div>

          {!isGmail && (
            <div>
              <label className={LABEL}>Tenant ID</label>
              <input ref={refs.tenantId} type="text" defaultValue={initial.tenantId} autoComplete="off" {...inputProps} />
            </div>
          )}

          {isEdit && (
            <div>
              <label className={LABEL}>Status</label>
              <CustomSelect value={status} onChange={setStatus}
                options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
              style={{ border: '1px solid var(--border-subtle)' }}>Cancel</button>
            <button type="submit" disabled={isPending}
              className="flex-1 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 transition-[background,box-shadow]"
              style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.3)' }}>
              {isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function MailboxesTab() {
  const qc = useQueryClient()
  const [providerTab, setProviderTab] = useState<MailboxProvider>('AZURE')
  const [modal, setModal] = useState<'create' | { edit: MailboxConfig } | null>(null)

  const { data: mailboxes = [], isLoading } = useQuery({ queryKey: ['admin-mailboxes'], queryFn: adminListMailboxes })
  const visible = mailboxes.filter(mb => (mb.provider ?? 'AZURE') === providerTab)

  const deleteMut = useMutation({
    mutationFn: adminDeleteMailbox,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-mailboxes'] }),
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Mailbox Configurations</h2>
          <p className="text-xs text-slate-500 mt-0.5">Manage connected mailboxes</p>
        </div>
        <button onClick={() => setModal('create')}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-all"
          style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.35)' }}>
          <Plus size={14} /> Add mailbox
        </button>
      </div>

      {/* Provider tabs */}
      <div className="flex gap-1 mb-4" style={{ borderBottom: '1px solid var(--table-border)' }}>
        {(['AZURE', 'GMAIL'] as MailboxProvider[]).map(p => {
          const count = mailboxes.filter(mb => (mb.provider ?? 'AZURE') === p).length
          const active = providerTab === p
          return (
            <button key={p} onClick={() => setProviderTab(p)}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-all relative"
              style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: active ? '2px solid #1461d2' : '2px solid transparent', marginBottom: '-1px' }}>
              {p === 'AZURE' ? 'Azure (Microsoft 365)' : 'Gmail (Google)'}
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold" style={
                p === 'GMAIL'
                  ? { background: 'rgba(239,68,68,0.14)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)' }
                  : { background: 'rgba(20,97,210,0.14)', color: 'var(--accent)', border: '1px solid rgba(20,97,210,0.28)' }
              }>{count}</span>
            </button>
          )
        })}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin text-[#1461d2]" /></div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--table-border)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: 'var(--navy-700)', borderBottom: '1px solid var(--table-border)' }}>
                {['Name', 'Email', 'Status', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-slate-500 font-semibold uppercase tracking-wider text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((mb, i) => (
                <tr key={mb.id}
                  style={{ borderBottom: '1px solid var(--table-border)', background: i % 2 === 0 ? 'var(--table-row-alt)' : 'transparent' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(20,97,210,0.06)')}
                  onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? 'var(--table-row-alt)' : 'transparent')}>
                  <td className="px-4 py-3 text-slate-200 font-medium">{mb.configName}</td>
                  <td className="px-4 py-3 text-slate-400">{mb.mailboxEmail}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={
                      mb.status === 'ACTIVE'
                        ? { background: 'var(--status-active-bg)', color: 'var(--status-active-color)', border: '1px solid var(--status-active-border)' }
                        : { background: 'var(--status-inactive-bg)', color: 'var(--status-inactive-color)', border: '1px solid var(--status-inactive-border)' }
                    }>{mb.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 justify-end">
                      <button onClick={() => setModal({ edit: mb })} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
                        onMouseLeave={e => (e.currentTarget.style.background = '')}><Pencil size={13} /></button>
                      <button onClick={() => deleteMut.mutate(mb.id)} className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 transition-colors"
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
                        onMouseLeave={e => (e.currentTarget.style.background = '')}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-600 text-xs">No {providerTab === 'GMAIL' ? 'Gmail' : 'Azure'} mailboxes configured</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {modal === 'create' && (
        <MailboxModal
          initial={{ provider: 'AZURE', mailboxEmail: '', clientId: '', clientSecret: '', tenantId: '' }}
          isEdit={false}
          onClose={() => setModal(null)}
          onSaved={() => setModal(null)}
        />
      )}

      {modal && typeof modal === 'object' && (
        <MailboxModal
          initial={{ ...modal.edit, clientSecret: modal.edit.clientSecret ?? '', __id: modal.edit.id }}
          isEdit={true}
          onClose={() => setModal(null)}
          onSaved={() => setModal(null)}
        />
      )}
    </div>
  )
}
