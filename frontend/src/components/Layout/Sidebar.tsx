import { Inbox } from 'lucide-react'
import { clsx } from 'clsx'
import type { MailboxConfig, MailboxProvider } from '../../types'

interface SidebarProps {
  mailboxes: MailboxConfig[]
  selectedId: string | null
  onSelect: (id: string) => void
  providerFilter: MailboxProvider
  onProviderFilterChange: (f: MailboxProvider) => void
}

const FILTERS: { value: MailboxProvider; label: string }[] = [
  { value: 'AZURE', label: 'Azure' },
  { value: 'GMAIL', label: 'Gmail' },
]

export default function Sidebar({ mailboxes, selectedId, onSelect, providerFilter, onProviderFilterChange }: SidebarProps) {
  const visible = mailboxes.filter(m => (m.provider ?? 'AZURE') === providerFilter)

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

      {/* Mailbox tabs — order from server (admin-set sortOrder) */}
      {visible.length === 0 && (
        <p className="text-xs text-slate-500 px-2">No mailboxes</p>
      )}
      {visible.map(mb => (
        <button
          key={mb.id}
          onClick={() => onSelect(mb.id)}
          className={clsx(
            'flex items-center gap-1.5 px-3 h-full text-xs font-medium whitespace-nowrap border-b-2 transition-all select-none',
            selectedId === mb.id
              ? 'border-[#1461d2] text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-300',
          )}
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
