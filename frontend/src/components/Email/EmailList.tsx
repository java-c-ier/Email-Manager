import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listEmails } from '../../api/mailbox'
import EmailItem from './EmailItem'
import type { Email } from '../../types'
import { Loader2, RefreshCw, ChevronLeft, ChevronRight, ChevronDown, Search, X } from 'lucide-react'
import { useToastStore } from '../../store/toast'
import { useAuthStore } from '../../store/auth'

function isCredentialError(msg: string) {
  return /no password specified|invalid_client|client_secret|Token acquisition|IMAP.*(failed|error)|Authentication/i.test(msg)
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

function PageSizeDropdown({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <style>{`
        @keyframes dropdownIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)  scale(1); }
        }
        @keyframes dropdownOut {
          from { opacity: 1; transform: translateY(0)  scale(1); }
          to   { opacity: 0; transform: translateY(-6px) scale(0.97); }
        }
      `}</style>

      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-lg text-xs font-medium transition-[border-color,box-shadow]"
        style={{
          background: 'var(--navy-700)',
          color: 'var(--text-primary)',
          border: open ? '1px solid rgba(20,97,210,0.4)' : '1px solid var(--border-accent)',
          boxShadow: open ? '0 0 0 2px rgba(20,97,210,0.12)' : 'none',
        }}
      >
        {value} / page
        <ChevronDown
          size={11}
          style={{
            color: 'var(--text-muted)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        />
      </button>

      {open && (
        <div
          className="absolute left-0 top-[calc(100%+5px)] z-50 rounded-xl overflow-hidden"
          style={{
            background: 'var(--navy-800)',
            border: '1px solid var(--border-accent)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.35)',
            minWidth: '110px',
            animation: 'dropdownIn 0.15s cubic-bezier(0.16,1,0.3,1)',
          }}
        >
          <div className="p-1">
            {PAGE_SIZE_OPTIONS.map(n => (
              <button
                key={n}
                onClick={() => { onChange(n); setOpen(false) }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-all"
                style={{
                  color: n === value ? 'var(--badge-blue)' : 'var(--text-secondary)',
                  background: n === value ? 'rgba(20,97,210,0.12)' : 'transparent',
                }}
                onMouseEnter={e => { if (n !== value) { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)' } }}
                onMouseLeave={e => { if (n !== value) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)' } }}
              >
                {n} / page
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

interface EmailListProps {
  mailboxConfigId: string
  selectedEmailId: string | null
  onSelect: (email: Email) => void
  onFetchingChange?: (fetching: boolean) => void
  onRefetchReady?: (refetch: () => void) => void
  onRefetchFnReady?: (refetch: () => Promise<unknown>) => void
  onPageChange?: () => void
}

export default function EmailList({ mailboxConfigId, selectedEmailId, onSelect, onFetchingChange, onRefetchReady, onRefetchFnReady, onPageChange }: EmailListProps) {
  const [pageSize, setPageSize] = useState(20)
  const [nextLinkStack, setNextLinkStack] = useState<string[]>([])
  const [totalCount, setTotalCount] = useState<number | null>(null)
  const [unreadCount, setUnreadCount] = useState<number | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('') // committed query, sent to the server
  const currentNextLink = nextLinkStack[nextLinkStack.length - 1]
  const showToast = useToastStore((s) => s.show)

  const commitSearch = (value: string) => {
    const q = value.trim()
    if (q === search) return
    onPageChange?.()
    setNextLinkStack([])
    setSearch(q)
  }

  // Debounce typing; Enter commits immediately.
  useEffect(() => {
    const t = setTimeout(() => commitSearch(searchInput), 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  // Search is per mailbox
  useEffect(() => { setSearchInput(''); setSearch('') }, [mailboxConfigId])

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['emails', mailboxConfigId, pageSize, currentNextLink ?? 'page1', search],
    queryFn: () => listEmails(mailboxConfigId, 'inbox', currentNextLink, pageSize, search || undefined),
    enabled: !!mailboxConfigId,
    staleTime: 0,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (error && isCredentialError((error as Error).message)) {
      const isAdmin = useAuthStore.getState().isAdmin()
      showToast(isAdmin
        ? 'Mailbox credentials missing or invalid. Update in Admin → Mailboxes.'
        : 'Mailbox credentials missing or invalid. Contact your Admin.')
    }
  }, [error, showToast])

  useEffect(() => {
    if (data?.totalCount != null) setTotalCount(data.totalCount)
    if (data?.unreadCount != null) setUnreadCount(data.unreadCount)
  }, [data])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onFetchingChange?.(isFetching) }, [isFetching])
  useEffect(() => {
    // one-time registration per mailbox — callbacks are stable refs
    onRefetchReady?.(() => { setNextLinkStack([]); refetch() })
    onRefetchFnReady?.(refetch)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mailboxConfigId])

  const page = nextLinkStack.length + 1

  const handleNext = () => {
    if (data?.nextLink) { onPageChange?.(); setNextLinkStack(prev => [...prev, data.nextLink!]) }
  }
  const handlePrev = () => { onPageChange?.(); setNextLinkStack(prev => prev.slice(0, -1)) }
  const handleSizeChange = (newSize: number) => { onPageChange?.(); setPageSize(newSize); setNextLinkStack([]); setTotalCount(null); setUnreadCount(null) }
  const handleRefresh = () => { setNextLinkStack([]); refetch() }
  const handleSelect = (email: Email) => { onSelect(email) }

  return (
    <div
      className="w-72 flex-shrink-0 flex flex-col overflow-hidden"
      style={{
        background: 'var(--navy-800)',
        borderRight: '1px solid var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-2.5 flex-shrink-0 space-y-2"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300 tracking-wide uppercase">Inbox</span>
          <button
            onClick={handleRefresh}
            disabled={isFetching}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 transition-colors disabled:opacity-40"
            style={{}}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = '')}
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin text-[#1461d2]' : ''} />
          </button>
        </div>

        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <input
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') commitSearch(searchInput) }}
            placeholder="Search subject in mailbox"
            className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs outline-none"
            style={{ background: 'var(--navy-700)', color: 'var(--text-primary)', border: '1px solid var(--border-accent)' }}
          />
          {searchInput && (
            <button
              onClick={() => { setSearchInput(''); commitSearch('') }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <PageSizeDropdown value={pageSize} onChange={handleSizeChange} />
          <div className="flex items-center gap-0.5">
            <button
              onClick={handlePrev}
              disabled={page === 1 || isFetching}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-200 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs text-slate-500 px-2 text-center font-medium whitespace-nowrap">Page {page}</span>
            <button
              onClick={handleNext}
              disabled={!data?.nextLink || isFetching}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-200 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center h-32">
            <Loader2 size={20} className="animate-spin text-[#1461d2]" />
          </div>
        )}
        {error && !isCredentialError((error as Error).message) && (
          <div className="p-4 text-xs text-red-400 text-center">{(error as Error).message}</div>
        )}
        {data?.items.map(email => (
          <EmailItem key={email.id} email={email} selected={email.id === selectedEmailId} onSelect={handleSelect} />
        ))}
        {data?.items.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center h-32 gap-2">
            <span className="text-2xl">📭</span>
            <p className="text-xs text-slate-600">{search ? `No subjects match "${search}"` : 'No emails'}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      {data && data.items.length > 0 && search && (
        <div
          className="px-4 py-2 flex-shrink-0 flex items-center justify-center"
          style={{ borderTop: '1px solid rgba(255,255,255,0.35)' }}
        >
          <span className="text-[11px] text-slate-500">
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{data.totalCount ?? data.items.length}</span> matching subjects
          </span>
        </div>
      )}
      {data && data.items.length > 0 && !search && (() => {
        const total  = totalCount ?? data.items.length
        const unreads = unreadCount ?? 0
        const reads   = total - unreads
        return (
          <div
            className="px-4 py-2 flex-shrink-0 flex items-center justify-center gap-3"
            style={{ borderTop: '1px solid rgba(255,255,255,0.35)' }}
          >
            <span className="text-[11px] text-slate-500">
              Total <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{total}</span>
            </span>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>·</span>
            <span className="text-[11px]" style={{ color: 'var(--accent)' }}>
              Unread <span className="font-semibold">{unreads}</span>
            </span>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>·</span>
            <span className="text-[11px] text-slate-500">
              Read <span className="font-semibold">{reads}</span>
            </span>
          </div>
        )
      })()}
    </div>
  )
}
