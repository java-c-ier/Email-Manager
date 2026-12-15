import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminListMailboxes, adminCreateMailbox, adminUpdateMailbox, adminDeleteMailbox, adminReorderMailboxes } from '../../api/admin'
import type { MailboxConfig, MailboxConfigRequest, MailboxProvider } from '../../types'
import { Plus, Pencil, Trash2, Loader2, X, GripVertical } from 'lucide-react'
import CustomSelect from '../ui/CustomSelect'
import ModalOverlay from '../ui/ModalOverlay'
import ConfirmModal from '../ui/ConfirmModal'
import { repeatKey } from '../../utils/input'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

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
    <ModalOverlay onClose={onClose} maxWidth="max-w-md">
      {(close) => (
        <div className="rounded-2xl p-6 shadow-2xl"
          style={{ background: 'var(--navy-800)', border: '1px solid rgba(20,97,210,0.18)', boxShadow: '0 32px 80px rgba(0,0,0,0.6)' }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-white">{isEdit ? 'Edit Mailbox' : 'Add Mailbox'}</h3>
            <button onClick={close} className="p-1 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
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
              <button type="button" onClick={close}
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
      )}
    </ModalOverlay>
  )
}

// ── Sortable row ──────────────────────────────────────────────────────────────

function SortableRow({ mb, index, onEdit, onDelete }: {
  mb: MailboxConfig
  index: number
  onEdit: (mb: MailboxConfig) => void
  onDelete: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: mb.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    borderBottom: '1px solid var(--table-border)',
    background: isDragging ? 'rgba(20,97,210,0.1)' : index % 2 === 0 ? 'var(--table-row-alt)' : 'transparent',
    cursor: isDragging ? 'grabbing' : 'default',
  }

  return (
    <tr ref={setNodeRef} style={style}
      onMouseEnter={e => { if (!isDragging) e.currentTarget.style.background = 'rgba(20,97,210,0.06)' }}
      onMouseLeave={e => { if (!isDragging) e.currentTarget.style.background = index % 2 === 0 ? 'var(--table-row-alt)' : 'transparent' }}>
      {/* drag handle */}
      <td className="pl-3 pr-1 py-3 w-6">
        <button {...attributes} {...listeners}
          className="text-slate-600 hover:text-slate-400 transition-colors rounded"
          style={{ cursor: 'grab', touchAction: 'none' }}>
          <GripVertical size={14} />
        </button>
      </td>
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
          <button onClick={() => onEdit(mb)} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = '')}><Pencil size={13} /></button>
          <button onClick={() => onDelete(mb.id)} className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 transition-colors"
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
            onMouseLeave={e => (e.currentTarget.style.background = '')}><Trash2 size={13} /></button>
        </div>
      </td>
    </tr>
  )
}

// ── Main tab ──────────────────────────────────────────────────────────────────

export default function MailboxesTab() {
  const qc = useQueryClient()
  const [providerTab, setProviderTab] = useState<MailboxProvider>('AZURE')
  const [modal, setModal] = useState<'create' | { edit: MailboxConfig } | null>(null)
  const [localOrder, setLocalOrder] = useState<MailboxConfig[] | null>(null)
  const [pendingDelete, setPendingDelete] = useState<MailboxConfig | null>(null)

  const { data: mailboxes = [], isLoading } = useQuery({
    queryKey: ['admin-mailboxes'],
    queryFn: adminListMailboxes,
    // reset local order when server data arrives
    select: data => data,
  })

  // Use local optimistic order when dragging, fall back to server order
  const ordered = localOrder ?? mailboxes
  const visible = ordered.filter(mb => (mb.provider ?? 'AZURE') === providerTab)

  const deleteMut = useMutation({
    mutationFn: adminDeleteMailbox,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-mailboxes'] })
      qc.invalidateQueries({ queryKey: ['accessible-mailboxes'] })
    },
  })


  const reorderMut = useMutation({
    mutationFn: adminReorderMailboxes,
    onSuccess: () => {
      setLocalOrder(null) // let server data take over
      qc.invalidateQueries({ queryKey: ['admin-mailboxes'] })
      qc.invalidateQueries({ queryKey: ['accessible-mailboxes'] }) // sync inbox order
    },
    onError: () => setLocalOrder(null), // revert on error
  })

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    // Reorder within the visible (provider-filtered) list
    const oldIndex = visible.findIndex(mb => mb.id === active.id)
    const newIndex = visible.findIndex(mb => mb.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const reorderedVisible = arrayMove(visible, oldIndex, newIndex)

    // Merge back into full ordered list (other-provider items stay in place)
    const otherItems = ordered.filter(mb => (mb.provider ?? 'AZURE') !== providerTab)
    const newOrdered = [...reorderedVisible, ...otherItems]
    setLocalOrder(newOrdered)

    // Persist: assign sortOrder = index across all mailboxes in new full order
    reorderMut.mutate(
      newOrdered.map((mb, i) => ({ id: mb.id, sortOrder: i }))
    )
  }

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
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--table-border)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: 'var(--navy-700)', borderBottom: '1px solid var(--table-border)' }}>
                {['', 'Name', 'Email', 'Status', ''].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left text-slate-500 font-semibold uppercase tracking-wider text-[10px]"
                    style={i === 0 ? { width: 32, paddingLeft: 12, paddingRight: 4 } : {}}>{h}</th>
                ))}
              </tr>
            </thead>
            <SortableContext items={visible.map(mb => mb.id)} strategy={verticalListSortingStrategy}>
              <tbody>
                  {visible.map((mb, i) => (
                    <SortableRow
                      key={mb.id}
                      mb={mb}
                      index={i}
                      onEdit={mb => setModal({ edit: mb })}
                      onDelete={id => setPendingDelete(mailboxes.find(m => m.id === id) ?? null)}
                    />
                  ))}
                  {visible.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-600 text-xs">No {providerTab === 'GMAIL' ? 'Gmail' : 'Azure'} mailboxes configured</td></tr>
                  )}
                </tbody>
            </SortableContext>
          </table>
        </div>
        </DndContext>
      )}

      {modal === 'create' && (
        <MailboxModal
          initial={{ provider: 'AZURE', mailboxEmail: '', clientId: '', clientSecret: '', tenantId: '' }}
          isEdit={false}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); setLocalOrder(null) }}
        />
      )}

      {modal && typeof modal === 'object' && (
        <MailboxModal
          initial={{ ...modal.edit, clientSecret: modal.edit.clientSecret ?? '', __id: modal.edit.id }}
          isEdit={true}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); setLocalOrder(null) }}
        />
      )}

      {pendingDelete && (
        <ConfirmModal
          title="Delete mailbox permanently?"
          message={<><span className="text-slate-200 font-medium">{pendingDelete.mailboxEmail}</span> will be removed along with its user access grants and error logs. This cannot be undone.</>}
          onConfirm={() => deleteMut.mutateAsync(pendingDelete.id)}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </div>
  )
}
