import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { getEmail, markUnread, deleteEmail } from '../../api/mailbox'
import { format, parseISO } from 'date-fns'
import { Loader2, MailX, Paperclip, ExternalLink, Trash2 } from 'lucide-react'
import { useToastStore } from '../../store/toast'
import { useAuthStore } from '../../store/auth'
import type { Email } from '../../types'

interface PagedEmailsCache {
  items: Email[]
  nextLink?: string
  totalCount?: number
  unreadCount?: number
}

function isCredentialError(msg: string) {
  return /no password specified|invalid_client|client_secret|Token acquisition|IMAP.*(failed|error)|Authentication/i.test(msg)
}

interface EmailReaderProps {
  mailboxConfigId: string
  emailId: string
  access: { canRead: boolean; canMarkUnread: boolean; canDelete: boolean }
  onStatusChange?: () => void
  listIsFetching?: boolean
  listRefetch?: () => Promise<unknown>
}

export default function EmailReader({ mailboxConfigId, emailId, access, onStatusChange, listRefetch }: EmailReaderProps) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.show)

  const { data: email, isLoading, error } = useQuery({
    queryKey: ['email', mailboxConfigId, emailId],
    queryFn: () => getEmail(mailboxConfigId, emailId),
    enabled: !!emailId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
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
    if (email?.id) {
      if (access.canMarkUnread) {
        // Backend marked email as read — sync local cache
        qc.setQueriesData<PagedEmailsCache>(
          { queryKey: ['emails', mailboxConfigId] },
          (old) => old?.items
            ? { ...old, items: old.items.map((e) => e.id === emailId ? { ...e, isRead: true } : e) }
            : old
        )
        listRefetch?.()
      }
      // If !canMarkUnread: backend skipped auto-mark-read, keep local state as-is
    }
  }, [email?.id, emailId, mailboxConfigId, qc, listRefetch, access.canMarkUnread])

  const markUnreadMut = useMutation({
    mutationFn: () => markUnread(mailboxConfigId, emailId),
    onSuccess: async () => {
      qc.setQueriesData<PagedEmailsCache>(
        { queryKey: ['emails', mailboxConfigId] },
        (old) => old?.items
          ? { ...old, items: old.items.map((e) => e.id === emailId ? { ...e, isRead: false } : e) }
          : old
      )
      listRefetch?.()
      onStatusChange?.()
    },
  })

  const deleteMut = useMutation({
    mutationFn: () => deleteEmail(mailboxConfigId, emailId),
    onSuccess: async () => {
      qc.setQueriesData<PagedEmailsCache>(
        { queryKey: ['emails', mailboxConfigId] },
        (old) => old?.items
          ? { ...old, items: old.items.filter((e) => e.id !== emailId) }
          : old
      )
      listRefetch?.()
      onStatusChange?.()
    },
  })

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--navy-900)' }}>
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={24} className="animate-spin text-[#1461d2]" />
          <p className="text-xs text-slate-600">Loading email…</p>
        </div>
      </div>
    )
  }

  if (error && !isCredentialError((error as Error).message)) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--navy-900)' }}>
        <p className="text-sm text-red-400">{(error as Error).message}</p>
      </div>
    )
  }

  if (!email) return null

  const date = email.receivedDateTime
    ? format(parseISO(email.receivedDateTime), 'MMM d, yyyy · h:mm a')
    : ''

  const senderInitial = (email.sender?.name || email.sender?.address || '?')[0].toUpperCase()

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <div
        className="px-6 py-5 flex-shrink-0"
        style={{
          background: 'var(--navy-800)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        {/* Subject + actions */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-white leading-snug flex-1">
            {email.subject || '(no subject)'}
          </h2>
          <div className="flex items-center gap-2 flex-shrink-0">
            {access.canDelete && (
              <button
                onClick={() => deleteMut.mutate()}
                disabled={deleteMut.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all disabled:opacity-50"
                style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', color: '#f87171' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.15)'; e.currentTarget.style.boxShadow = '0 0 12px rgba(239,68,68,0.35)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.5)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; e.currentTarget.style.boxShadow = ''; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.25)' }}
              >
                {deleteMut.isPending
                  ? <Loader2 size={13} className="animate-spin" />
                  : <Trash2 size={13} />}
                Delete
              </button>
            )}
            {access.canMarkUnread && (
              <button
                onClick={() => markUnreadMut.mutate()}
                disabled={markUnreadMut.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-300 transition-all disabled:opacity-50"
                style={{ border: '1px solid var(--border-subtle)' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,97,210,0.08)'; e.currentTarget.style.color = 'rgb(20,97,210)'; e.currentTarget.style.borderColor = 'rgba(20,97,210,0.35)' }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = ''; e.currentTarget.style.borderColor = '' }}
              >
                {markUnreadMut.isPending
                  ? <Loader2 size={13} className="animate-spin" />
                  : <MailX size={13} />}
                Mark unread
              </button>
            )}
            {email.webLink && (
              <a
                href={email.webLink}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 transition-colors"
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
                onMouseLeave={e => (e.currentTarget.style.background = '')}
              >
                <ExternalLink size={15} />
              </a>
            )}
          </div>
        </div>

        {/* Metadata */}
        <div className="space-y-2 text-xs">
          {/* From */}
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
              style={{ background: 'var(--accent)' }}
            >
              {senderInitial}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-slate-200 font-semibold">{email.sender?.name}</span>
                <span className="text-slate-500">&lt;{email.sender?.address}&gt;</span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-slate-600">{date}</span>
                {email.hasAttachments && <span className="flex items-center gap-1 text-slate-500"><Paperclip size={11} /> Attachments</span>}
              </div>
            </div>
          </div>

          {/* To */}
          {email.toRecipients?.length > 0 && (
            <div className="flex items-start gap-2 pl-11">
              <span className="text-slate-600 w-5 flex-shrink-0">To</span>
              <div className="flex flex-wrap gap-x-2 gap-y-1">
                {email.toRecipients.map((r, i) => (
                  <span key={i} className="text-slate-400">
                    {r.name ? <>{r.name} <span className="text-slate-600">&lt;{r.address}&gt;</span></> : r.address}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* CC */}
          {email.ccRecipients && email.ccRecipients.length > 0 && (
            <div className="flex items-start gap-2 pl-11">
              <span className="text-slate-600 w-5 flex-shrink-0">CC</span>
              <div className="flex flex-wrap gap-x-2 gap-y-1">
                {email.ccRecipients.map((r, i) => (
                  <span key={i} className="text-slate-400">
                    {r.name ? <>{r.name} <span className="text-slate-600">&lt;{r.address}&gt;</span></> : r.address}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6" style={{ background: 'var(--navy-900)', overscrollBehaviorY: 'none', willChange: 'scroll-position', transform: 'translateZ(0)' }}>
        {email.bodyContentType === 'html' ? (
          <iframe
            srcDoc={`<!DOCTYPE html><html><head><style>html,body{background:#ffffff!important;color:#1a1a1a!important;margin:12px;font-family:sans-serif;font-size:13px;line-height:1.6;overflow:hidden}a{color:#1461d2!important}</style></head><body>${email.bodyContent || ''}</body></html>`}
            className="w-full rounded-xl"
            scrolling="no"
            style={{ border: 'none', boxShadow: '0 2px 16px rgba(0,0,0,0.18)', minHeight: 200, display: 'block', overflow: 'hidden' }}
            onLoad={e => {
              const iframe = e.currentTarget as HTMLIFrameElement
              const doc = iframe.contentDocument
              if (doc) iframe.style.height = doc.documentElement.scrollHeight + 'px'
            }}
          />
        ) : (
          <pre className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed font-sans">
            {email.bodyContent}
          </pre>
        )}
      </div>
    </div>
  )
}
