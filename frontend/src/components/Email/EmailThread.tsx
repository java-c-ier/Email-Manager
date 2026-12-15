import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { ChevronDown, ChevronRight, MessagesSquare } from 'lucide-react'
import { getThread } from '../../api/mailbox'
import AttachmentChip from './AttachmentChip'
import EmailBody from './EmailBody'
import type { Email } from '../../types'

function ThreadItem({ email }: { email: Email }) {
  const [open, setOpen] = useState(false)
  const date = email.receivedDateTime ? format(parseISO(email.receivedDateTime), 'MMM d, yyyy · h:mm a') : ''
  const who = email.sender?.name || email.sender?.address || 'Unknown'
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border-subtle)', background: 'var(--navy-800)' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left px-4 py-3 flex items-start gap-3"
        onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
        onMouseLeave={e => (e.currentTarget.style.background = '')}
      >
        <Chevron size={14} className="text-slate-500 mt-1 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-200 truncate">{who}</span>
            <span className="text-xs text-slate-600 flex-shrink-0">{date}</span>
          </div>
          {!open && email.bodyPreview && (
            <p className="text-xs text-slate-500 truncate mt-0.5">{email.bodyPreview}</p>
          )}
        </div>
      </button>
      {email.attachments && email.attachments.length > 0 && (
        <div className="px-4 pb-3 pl-10 flex flex-wrap gap-1.5">
          {email.attachments.map((a, i) => <AttachmentChip key={i} attachment={a} />)}
        </div>
      )}
      {open && (
        <div className="px-4 pb-4">
          <EmailBody email={email} />
        </div>
      )}
    </div>
  )
}

export default function EmailThread({ mailboxConfigId, emailId }: { mailboxConfigId: string; emailId: string }) {
  const { data: thread } = useQuery({
    queryKey: ['thread', mailboxConfigId, emailId],
    queryFn: () => getThread(mailboxConfigId, emailId),
    enabled: !!emailId,
    retry: false,
    refetchOnWindowFocus: false,
  })

  // Failures and single-message conversations render nothing.
  if (!thread || thread.length === 0) return null

  return (
    <div className="mt-6">
      <div className="flex items-center gap-2 mb-3 text-xs text-slate-500">
        <MessagesSquare size={13} />
        <span>Earlier messages in this conversation ({thread.length})</span>
      </div>
      <div className="space-y-2">
        {thread.map(m => <ThreadItem key={m.id} email={m} />)}
      </div>
    </div>
  )
}
