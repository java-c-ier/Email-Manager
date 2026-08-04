import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminListUsers, adminListMailboxes, adminGrantAccess, adminRevokeAccess, adminGetUserMailboxes } from '../../api/admin'
import type { AccessGrantRequest } from '../../types'
import { ShieldCheck, ShieldX, Loader2 } from 'lucide-react'
import CustomSelect from '../ui/CustomSelect'
import { useToastStore } from '../../store/toast'

export default function AccessTab() {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.show)
  const [selectedUserId, setSelectedUserId] = useState<string>('')
  const [provider, setProvider] = useState<'AZURE' | 'GMAIL' | null>(null)
  const [grantForm, setGrantForm] = useState<AccessGrantRequest>({ userId: '', mailboxConfigId: '', canRead: true, canMarkUnread: false, canDelete: false })
  const [formError, setFormError] = useState<string | null>(null)

  const { data: users = [] } = useQuery({ queryKey: ['admin-users'], queryFn: adminListUsers })
  const { data: mailboxes = [] } = useQuery({ queryKey: ['admin-mailboxes'], queryFn: adminListMailboxes })
  const { data: userMailboxes = [], isLoading: loadingAccess } = useQuery({
    queryKey: ['user-mailboxes', selectedUserId],
    queryFn: () => adminGetUserMailboxes(selectedUserId),
    enabled: !!selectedUserId,
  })

  const grantMut = useMutation({
    mutationFn: adminGrantAccess,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user-mailboxes', selectedUserId] })
      setFormError(null)
      setProvider(null)
      setGrantForm({ userId: '', mailboxConfigId: '', canRead: true, canMarkUnread: false, canDelete: false })
    },
    onError: (e: Error) => setFormError(e.message),
  })
  const revokeMut = useMutation({
    mutationFn: ({ userId, mailboxConfigId }: { userId: string; mailboxConfigId: string }) => adminRevokeAccess(userId, mailboxConfigId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-mailboxes', selectedUserId] }),
  })

  const handleGrant = (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null)
    if (!grantForm.mailboxConfigId) { showToast('No mailbox selected.'); return }
    grantMut.mutate({ ...grantForm, userId: selectedUserId })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-white">Access Management</h2>
        <p className="text-xs text-slate-500 mt-0.5">Control which users can access which mailboxes</p>
      </div>

      {/* User selector */}
      <div className="rounded-xl p-5" style={{ background: 'var(--navy-800)', border: '1px solid var(--table-border)' }}>
        <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Select User</label>
        <CustomSelect
          value={selectedUserId}
          onChange={setSelectedUserId}
          placeholder="Choose a user…"
          style={{ width: 280 }}
          options={
            users.filter(u => u.role?.toLowerCase() !== 'admin').length === 0
              ? [{ value: '', label: 'None' }]
              : users.filter(u => u.role?.toLowerCase() !== 'admin').map(u => ({ value: u.id, label: `${u.username} (${u.fullName})` }))
          }
          disabledValues={users.filter(u => u.role?.toLowerCase() !== 'admin').length === 0 ? [''] : []}
        />
      </div>

      {selectedUserId && (
        <>
          {/* Grant form */}
          <div className="rounded-xl p-5" style={{ background: 'var(--navy-800)', border: '1px solid rgba(20,97,210,0.15)' }}>
            <h3 className="text-xs font-semibold text-slate-300 mb-4 uppercase tracking-wider">Grant / Update Access</h3>
            {formError && (
              <div className="mb-4 p-3 rounded-lg text-red-400 text-xs" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>{formError}</div>
            )}
            <form onSubmit={handleGrant}>
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex-shrink-0">
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Provider</label>
                  <div className="flex gap-1.5">
                    {(['AZURE', 'GMAIL'] as const).map(p => (
                      <button key={p} type="button" onClick={() => { setProvider(p); setGrantForm(f => ({ ...f, mailboxConfigId: '' })) }}
                        className="px-6 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap"
                        style={provider === p
                          ? { background: 'rgba(20,97,210,0.15)', border: '1px solid rgba(20,97,210,0.35)', color: 'rgb(20,97,210)' }
                          : { background: 'var(--navy-700)', border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }
                        }
                        onMouseEnter={e => {
                          e.currentTarget.style.background = provider === p ? 'rgba(20,97,210,0.25)' : 'rgba(20,97,210,0.07)'
                          e.currentTarget.style.color = provider === p ? 'rgb(20,97,210)' : 'var(--text-primary)'
                          e.currentTarget.style.borderColor = 'rgb(20,97,210)'
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.background = provider === p ? 'rgba(20,97,210,0.15)' : 'var(--navy-700)'
                          e.currentTarget.style.color = provider === p ? 'rgb(20,97,210)' : 'var(--text-muted)'
                          e.currentTarget.style.borderColor = provider === p ? 'rgba(20,97,210,0.35)' : 'var(--border-subtle)'
                        }}
                        >{p === 'AZURE' ? 'Azure' : 'Gmail'}</button>
                    ))}
                  </div>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Mailbox</label>
                  <CustomSelect
                    value={grantForm.mailboxConfigId}
                    onChange={v => setGrantForm(f => ({ ...f, mailboxConfigId: v }))}
                    placeholder="Select mailbox"
                    options={provider ? mailboxes.filter(mb => (mb.provider ?? 'AZURE') === provider).map(mb => ({ value: mb.id, label: mb.mailboxEmail })) : []}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Permissions</label>
                  <div className="flex items-center gap-2">
                    {([
                      { key: 'canMarkUnread', label: 'Can mark unread' },
                      { key: 'canDelete',     label: 'Can delete' },
                    ] as const).map(({ key, label }) => {
                      const active = grantForm[key]
                      return (
                        <button key={key} type="button"
                          onClick={() => setGrantForm(f => ({ ...f, [key]: !f[key] }))}
                          className="px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all select-none"
                          style={active
                            ? { background: 'rgba(20,97,210,0.15)', border: '1px solid rgba(20,97,210,0.35)', color: 'rgb(20,97,210)' }
                            : { background: 'var(--navy-700)', border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }
                          }
                          onMouseEnter={e => {
                            e.currentTarget.style.background = active ? 'rgba(20,97,210,0.25)' : 'rgba(20,97,210,0.07)'
                            e.currentTarget.style.color = active ? 'rgb(20,97,210)' : 'var(--text-primary)'
                            e.currentTarget.style.borderColor = 'rgb(20,97,210)'
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = active ? 'rgba(20,97,210,0.15)' : 'var(--navy-700)'
                            e.currentTarget.style.color = active ? 'rgb(20,97,210)' : 'var(--text-muted)'
                            e.currentTarget.style.borderColor = active ? 'rgba(20,97,210,0.35)' : 'var(--border-subtle)'
                          }}
                          >{label}</button>
                      )
                    })}
                  </div>
                </div>

                <button type="submit" disabled={grantMut.isPending}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap disabled:opacity-60 transition-all"
                  style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.3)' }}>
                  <ShieldCheck size={14} />
                  {grantMut.isPending ? 'Granting…' : 'Grant access'}
                </button>
              </div>
            </form>
          </div>

          {/* Current access */}
          <div>
            <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-3">Current Access</h3>
            {loadingAccess ? (
              <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-[#1461d2]" /></div>
            ) : (
              <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--table-border)' }}>
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ background: 'var(--navy-700)', borderBottom: '1px solid var(--table-border)' }}>
                      {['Mailbox', 'Email', 'Permissions', 'Status', ''].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-slate-500 font-semibold uppercase tracking-wider text-[10px]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {userMailboxes.map((mb, i) => (
                      <tr key={mb.id}
                        style={{ borderBottom: '1px solid var(--table-border)', background: i % 2 === 0 ? 'var(--table-row-alt)' : 'transparent' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(20,97,210,0.06)')}
                        onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? 'var(--table-row-alt)' : 'transparent')}
                      >
                        <td className="px-4 py-3 text-slate-200 font-medium">{mb.configName}</td>
                        <td className="px-4 py-3 text-slate-400">{mb.mailboxEmail}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold" style={{ background: 'rgba(20,97,210,0.12)', color: 'var(--accent)', border: '1px solid rgba(20,97,210,0.2)' }}>
                              Can read
                            </span>
                            {mb.canMarkUnread && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold" style={{ background: 'rgba(20,97,210,0.12)', color: 'var(--accent)', border: '1px solid rgba(20,97,210,0.2)' }}>
                                Can mark unread
                              </span>
                            )}
                            {mb.canDelete && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold" style={{ background: 'rgba(20,97,210,0.12)', color: 'var(--accent)', border: '1px solid rgba(20,97,210,0.2)' }}>
                                Can delete
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={{ background: 'rgba(34,197,94,0.12)', color: 'var(--badge-green)', border: '1px solid rgba(34,197,94,0.2)' }}>Active</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => revokeMut.mutate({ userId: selectedUserId, mailboxConfigId: mb.id })}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ml-auto transition-all"
                            style={{ background: 'rgba(239,68,68,0.08)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.15)' }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)' }}
                          >
                            <ShieldX size={13} /> Revoke
                          </button>
                        </td>
                      </tr>
                    ))}
                    {userMailboxes.length === 0 && (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-600 text-xs">No access granted to this user</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {!selectedUserId && (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(20,97,210,0.1)', border: '1px solid rgba(20,97,210,0.2)' }}>
            <ShieldCheck size={20} style={{ color: "#1461d2" }} />
          </div>
          <p className="text-xs text-slate-500">Select a user above to manage their mailbox access</p>
        </div>
      )}
    </div>
  )
}
