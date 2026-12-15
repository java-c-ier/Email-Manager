import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { ChevronDown, ChevronRight, Paperclip } from 'lucide-react'
import AttachmentChip from './AttachmentChip'
import EmailBody from './EmailBody'
import type { Email, EmailRecipient } from '../../types'

function Recipients({ label, list }: { label: string; list?: EmailRecipient[] }) {
  if (!list || list.length === 0) return null
  return (
    <div className="flex items-start gap-2 pl-11">
      <span className="text-slate-600 w-5 flex-shrink-0">{label}</span>
      <div className="flex flex-wrap gap-x-2 gap-y-1">
        {list.map((r, i) => (
          <span key={i} className="text-slate-400">
            {r.name ? <>{r.name} <span className="text-slate-600">&lt;{r.address}&gt;</span></> : r.address}
          </span>
        ))}
      </div>
    </div>
  )
}

/** One message in a conversation: sender, date, recipients, attachment names, body. Click the header to collapse. */
export default function MessageCard({ email, mailboxConfigId }: { email: Email; mailboxConfigId: string }) {
  const [open, setOpen] = useState(true)
  const date = email.receivedDateTime ? format(parseISO(email.receivedDateTime), 'MMM d, yyyy · h:mm a') : ''
  const initial = (email.sender?.name || email.sender?.address || '?')[0].toUpperCase()
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <div className="py-5 first:pt-0" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      <div className="pb-3 space-y-2 text-xs">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center gap-3 text-left"
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
            style={{ background: 'var(--accent)' }}
          >
            {initial}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-slate-200 font-semibold">{email.sender?.name}</span>
              <span className="text-slate-500">&lt;{email.sender?.address}&gt;</span>
            </div>
            <div className="text-slate-600 mt-0.5">{date}</div>
            {!open && email.bodyPreview && (
              <div className="text-slate-500 truncate mt-0.5">{email.bodyPreview}</div>
            )}
          </div>
          <Chevron size={14} className="text-slate-500 flex-shrink-0" />
        </button>

        {open && (
          <>
            {/* Attachments — click one to download it straight from the mailbox */}
            {email.attachments && email.attachments.length > 0 && (
              <div className="flex items-start gap-2 pl-11">
                <Paperclip size={12} className="text-slate-500 mt-1.5 flex-shrink-0" />
                <div className="flex flex-wrap gap-1.5">
                  {email.attachments.map((a, i) => <AttachmentChip key={i} attachment={a} mailboxConfigId={mailboxConfigId} messageId={email.id} />)}
                </div>
              </div>
            )}
            <Recipients label="To" list={email.toRecipients} />
            <Recipients label="CC" list={email.ccRecipients} />
          </>
        )}
      </div>

      {open && <EmailBody email={email} />}
    </div>
  )
}
