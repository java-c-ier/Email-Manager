import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listEmails } from '../../api/mailbox'
import EmailItem from './EmailItem'
import type { Email } from '../../types'
import { Loader2, RefreshCw, ChevronLeft, ChevronRight, ChevronDown, Search, X, CalendarRange } from 'lucide-react'
import { useToastStore } from '../../store/toast'
import { useAuthStore } from '../../store/auth'

function isCredentialError(msg: string) {
  return /no password specified|invalid_client|client_secret|Token acquisition|IMAP.*(failed|error)|Authentication/i.test(msg)
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

const STATUS_BOXES = [
  { value: 'all', label: 'Total' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
] as const

type Status = (typeof STATUS_BOXES)[number]['value']

const EMPTY_RANGE = { fromDate: '', fromTime: '', toDate: '', toTime: '' }

/** Local date + time inputs -> Date. A year still being typed (e.g. 0002) counts as not set. */
function toDate(date: string, time: string) {
  return date >= '1970' ? new Date(`${date}T${time}`) : undefined
}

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

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * 12-hour time picker; the value stays 24-hour "HH:mm" ('' = not set).
 * The native time input can't be used: it follows the browser's 12/24-hour setting.
 */
function TimeSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [h, m] = value ? value.split(':').map(Number) : []
  const hour = value ? h % 12 || 12 : ''
  const minute = value ? m : ''
  const period = value && h >= 12 ? 'PM' : 'AM'
  // Picking any part first fills in the others (12:00 AM)
  const set = (nextHour: number, nextMinute: number, nextPeriod: string) =>
    onChange(`${pad((nextHour % 12) + (nextPeriod === 'PM' ? 12 : 0))}:${pad(nextMinute)}`)
  const className = 'flex-1 min-w-0 px-1 py-1 rounded-lg text-[11px] outline-none'
  const style = { background: 'var(--navy-700)', color: 'var(--text-primary)', border: '1px solid var(--border-accent)' }

  return (
    <div className="flex flex-1 gap-1">
      <select aria-label={`${label} hour`} className={className} style={style} value={hour}
        onChange={e => e.target.value ? set(Number(e.target.value), minute || 0, period) : onChange('')}>
        <option value="">Hour</option>
        {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      </select>
      <select aria-label={`${label} minute`} className={className} style={style} value={minute}
        onChange={e => set(hour || 12, Number(e.target.value), period)}>
        {!value && <option value="">Min</option>}
        {Array.from({ length: 60 }, (_, i) => <option key={i} value={i}>{pad(i)}</option>)}
      </select>
      <select aria-label={`${label} AM or PM`} className={className} style={style} value={period}
        onChange={e => set(hour || 12, minute || 0, e.target.value)}>
        <option>AM</option>
        <option>PM</option>
      </select>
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
  const [range, setRange] = useState(EMPTY_RANGE)
  const [showRange, setShowRange] = useState(false)
  const rangeRef = useRef<HTMLDivElement>(null)

  // The date popup closes on an outside click or Escape; the chosen dates stay applied.
  useEffect(() => {
    if (!showRange) return
    const onMouseDown = (e: MouseEvent) => {
      if (rangeRef.current && !rangeRef.current.contains(e.target as Node)) setShowRange(false)
    }
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowRange(false) }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [showRange])
  // Time is optional: "from" defaults to the start of the day, "to" to the end of it.
  const fromAt = toDate(range.fromDate, range.fromTime || '00:00')
  const toAt = toDate(range.toDate, range.toTime ? `${range.toTime}:59.999` : '23:59:59.999')
  const invalidRange = !!fromAt && !!toAt && fromAt > toAt
  const from = fromAt?.toISOString()
  const to = toAt?.toISOString()
  const [status, setStatus] = useState<Status>('all')
  const read = status === 'all' ? undefined : status === 'read'
  const searching = !!(search || from || to)
  const filtering = searching || status !== 'all'
  const currentNextLink = nextLinkStack[nextLinkStack.length - 1]
  const showToast = useToastStore((s) => s.show)

  const commitSearch = (value: string) => {
    const q = value.trim()
    if (q === search) return
    onPageChange?.()
    setNextLinkStack([])
    setSearch(q)
  }

  const updateRange = (next: typeof EMPTY_RANGE) => {
    onPageChange?.()
    setNextLinkStack([])
    setRange(next)
  }

  const updateStatus = (next: Status) => {
    if (next === status) return
    onPageChange?.()
    setNextLinkStack([])
    setStatus(next)
  }

  // Debounce typing; Enter commits immediately.
  useEffect(() => {
    const t = setTimeout(() => commitSearch(searchInput), 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  // Filters and counts are per mailbox
  useEffect(() => {
    setSearchInput(''); setSearch(''); setRange(EMPTY_RANGE); setShowRange(false)
    setStatus('all'); setTotalCount(null); setUnreadCount(null)
  }, [mailboxConfigId])

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['emails', mailboxConfigId, pageSize, currentNextLink ?? 'page1', search, from, to, status],
    queryFn: () => listEmails(mailboxConfigId, 'inbox', currentNextLink, pageSize, search || undefined, from, to, read),
    enabled: !!mailboxConfigId && !invalidRange,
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

  // While Unread/Read is selected the list's own count is filtered, so fetch the mailbox-wide numbers separately.
  // They are refreshed whenever the filtered count moves (e.g. an unread mail was opened).
  const { data: counts } = useQuery({
    queryKey: ['mailbox-counts', mailboxConfigId, data?.totalCount],
    queryFn: () => listEmails(mailboxConfigId, 'inbox', undefined, 1),
    enabled: status !== 'all' && data?.totalCount != null,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (filtering) return
    if (data?.totalCount != null) setTotalCount(data.totalCount)
    if (data?.unreadCount != null) setUnreadCount(data.unreadCount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])
  useEffect(() => {
    if (counts?.totalCount != null) setTotalCount(counts.totalCount)
    if (counts?.unreadCount != null) setUnreadCount(counts.unreadCount)
  }, [counts])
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

        <div ref={rangeRef} className="relative flex items-center gap-1.5">
        <div className="relative flex-1">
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
          <button
            onClick={() => setShowRange(v => !v)}
            className="p-1.5 rounded-lg flex-shrink-0"
            style={{
              background: 'var(--navy-700)',
              border: '1px solid var(--border-accent)',
              color: from || to ? 'var(--accent)' : 'var(--text-muted)',
            }}
            aria-label="Filter by date and time"
            aria-expanded={showRange}
            title="Filter by date and time"
          >
            <CalendarRange size={14} />
          </button>

          {/* Stays mounted so it can animate closed; `invisible` also takes it out of the tab order */}
          <div
            className={`absolute left-0 right-0 top-full mt-1 z-40 p-2 rounded-xl space-y-1.5 origin-top-right transition-all duration-200 ease-out motion-reduce:transition-none ${
              showRange ? 'visible opacity-100 translate-y-0 scale-100' : 'invisible opacity-0 -translate-y-2 scale-95'
            }`}
            style={{ background: 'var(--navy-800)', border: '1px solid var(--border-accent)', boxShadow: '0 12px 32px rgba(0,0,0,0.35)' }}
          >
            {(['from', 'to'] as const).map(end => (
              <div key={end} className="space-y-1">
                <div className="flex items-center gap-1">
                  <span className="w-7 text-[11px] text-slate-500 capitalize">{end}</span>
                  <input
                    type="date"
                    value={range[`${end}Date`]}
                    onChange={e => updateRange({ ...range, [`${end}Date`]: e.target.value })}
                    aria-label={`${end} date`}
                    className="flex-1 min-w-0 px-1.5 py-1 rounded-lg text-[11px] outline-none"
                    style={{ background: 'var(--navy-700)', color: 'var(--text-primary)', border: '1px solid var(--border-accent)' }}
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-7" />
                  <TimeSelect label={end} value={range[`${end}Time`]} onChange={v => updateRange({ ...range, [`${end}Time`]: v })} />
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between min-h-[16px]">
              <span className="text-[11px] text-red-400">{invalidRange && '"From" is after "To"'}</span>
              <button onClick={() => updateRange(EMPTY_RANGE)} className="text-[11px] text-slate-500 hover:text-slate-200">
                Clear dates
              </button>
            </div>
          </div>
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
            <p className="text-xs text-slate-600">{searching ? 'No mails match the filter' : status !== 'all' ? `No ${status} mails` : 'No emails'}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      {(totalCount != null || searching) && (
        <div className="px-3 py-1.5 flex-shrink-0 space-y-1" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          {searching && data && (
            <p className="text-[11px] text-slate-500 text-center">
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{data.totalCount ?? data.items.length}</span> matching mails
            </p>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            {STATUS_BOXES.map(({ value, label }) => {
              const unreads = unreadCount ?? 0
              const count = totalCount == null ? '–' : value === 'all' ? totalCount : value === 'unread' ? unreads : totalCount - unreads
              const active = status === value
              return (
                <button
                  key={value}
                  onClick={() => updateStatus(value)}
                  aria-pressed={active}
                  className="rounded-md py-0.5 flex flex-col items-center leading-tight"
                  style={{
                    background: active ? 'rgba(20,97,210,0.14)' : 'var(--navy-700)',
                    border: active ? '1px solid var(--accent)' : '1px solid var(--border-accent)',
                  }}
                >
                  <span className="text-[9px]" style={{ color: active ? 'var(--accent)' : 'var(--text-secondary)' }}>{label}</span>
                  <span className="text-[11px] font-semibold" style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}>{count}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
