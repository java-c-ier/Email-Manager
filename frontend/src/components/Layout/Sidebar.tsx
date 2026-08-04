import { useState, useRef, useEffect } from 'react'
import { Inbox } from 'lucide-react'
import { clsx } from 'clsx'
import type { MailboxConfig, MailboxProvider } from '../../types'

interface SidebarProps {
  mailboxes: MailboxConfig[]
  selectedId: string | null
  onSelect: (id: string) => void
  providerFilter: MailboxProvider
  onProviderFilterChange: (f: MailboxProvider) => void
  onOrderChange?: (orderedIds: string[]) => void
}

const FILTERS: { value: MailboxProvider; label: string }[] = [
  { value: 'AZURE', label: 'Azure' },
  { value: 'GMAIL', label: 'Gmail' },
]

const STORAGE_KEY = 'mailbox-tab-order'

function loadOrder(): string[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') }
  catch { return [] }
}

function mergeOrder(stored: string[], mailboxes: MailboxConfig[]): string[] {
  const ids = new Set(mailboxes.map(m => m.id))
  const valid = stored.filter(id => ids.has(id))
  const added = mailboxes.filter(m => !valid.includes(m.id)).map(m => m.id)
  return [...valid, ...added]
}

export default function Sidebar({ mailboxes, selectedId, onSelect, providerFilter, onProviderFilterChange, onOrderChange }: SidebarProps) {
  const [orderedIds, setOrderedIds] = useState<string[]>(() => mergeOrder(loadOrder(), mailboxes))
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const dragId = useRef<string | null>(null)

  useEffect(() => {
    setOrderedIds(prev => mergeOrder(prev, mailboxes))
  }, [mailboxes])

  const visible = orderedIds
    .map(id => mailboxes.find(m => m.id === id))
    .filter((m): m is MailboxConfig => !!m && (m.provider ?? 'AZURE') === providerFilter)

  const handleDragStart = (e: React.DragEvent, id: string) => {
    dragId.current = id
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragId.current !== id) setDragOverId(id)
  }

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    const sourceId = dragId.current
    if (!sourceId || sourceId === targetId) { cleanup(); return }
    setOrderedIds(prev => {
      const next = [...prev]
      const from = next.indexOf(sourceId)
      const to = next.indexOf(targetId)
      next.splice(from, 1)
      next.splice(to, 0, sourceId)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      onOrderChange?.(next)
      return next
    })
    cleanup()
  }

  const cleanup = () => { dragId.current = null; setDragOverId(null) }

  return (
    <div
      className="flex-shrink-0 flex items-center gap-1 px-4 overflow-x-auto"
      style={{
        background: 'var(--navy-800)',
        borderBottom: '1px solid rgba(20,97,210,0.1)',
        height: '44px',
        boxShadow: '0 1px 0 rgba(0,0,0,0.2)',
      }}
    >
      {/* Provider filter pills */}
      <div className="flex items-center gap-1 mr-3 flex-shrink-0">
        {FILTERS.map(f => (
          <button
            key={f.value}
            onClick={() => onProviderFilterChange(f.value)}
            className="px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap"
            style={providerFilter === f.value ? {
              background: 'rgba(20,97,210,0.18)',
              color: 'var(--text-primary)',
              border: '1px solid rgba(20,97,210,0.3)',
            } : {
              color: '#64748b',
              border: '1px solid transparent',
            }}
            onMouseEnter={e => { if (providerFilter !== f.value) e.currentTarget.style.color = '#94a3b8' }}
            onMouseLeave={e => { if (providerFilter !== f.value) e.currentTarget.style.color = '#64748b' }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div className="w-px h-4 flex-shrink-0 mr-3" style={{ background: 'var(--border-subtle)' }} />

      {/* Mailbox tabs */}
      {visible.length === 0 && (
        <p className="text-xs text-slate-500 px-2">No mailboxes</p>
      )}
      {visible.map(mb => (
        <button
          key={mb.id}
          draggable
          onDragStart={e => handleDragStart(e, mb.id)}
          onDragOver={e => handleDragOver(e, mb.id)}
          onDrop={e => handleDrop(e, mb.id)}
          onDragEnd={cleanup}
          onClick={() => onSelect(mb.id)}
          className={clsx(
            'flex items-center gap-1.5 px-3 h-full text-xs font-medium whitespace-nowrap border-b-2 transition-all select-none',
            selectedId === mb.id
              ? 'border-[#1461d2] text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-300',
            dragOverId === mb.id && 'opacity-50',
          )}
          style={{ cursor: 'grab' }}
        >
          <Inbox size={13} className="flex-shrink-0" />
          {mb.configName}
          <span
            className="ml-0.5 text-[10px] px-1.5 py-0.5 rounded-md font-semibold"
            style={mb.provider === 'GMAIL'
              ? { background: 'rgba(239,68,68,0.14)', color: 'var(--badge-red)', border: '1px solid rgba(239,68,68,0.25)' }
              : { background: 'rgba(20,97,210,0.14)', color: 'var(--accent)', border: '1px solid rgba(20,97,210,0.28)' }
            }
          >
            {mb.provider === 'GMAIL' ? 'G' : 'Az'}
          </span>
        </button>
      ))}
    </div>
  )
}
