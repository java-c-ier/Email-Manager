import { clsx } from 'clsx'
import { format, parseISO } from 'date-fns'
import { Paperclip } from 'lucide-react'
import type { Email } from '../../types'

interface EmailItemProps {
  email: Email
  selected: boolean
  onSelect: (email: Email) => void
}

function senderInitial(email: Email) {
  const name = email.sender?.name || email.sender?.address || '?'
  return name[0].toUpperCase()
}

const AVATAR_COLORS = ['var(--avatar-accent)', 'var(--avatar-accent)', 'var(--avatar-accent)', 'var(--avatar-accent)', 'var(--avatar-accent)', 'var(--avatar-accent)']
function avatarColor(str: string) {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export default function EmailItem({ email, selected, onSelect }: EmailItemProps) {
  const date = email.receivedDateTime
    ? format(parseISO(email.receivedDateTime), 'MMM d, h:mm a')
    : ''
  const senderKey = email.sender?.name || email.sender?.address || '?'
  const color = avatarColor(senderKey)

  return (
    <button
      onClick={() => onSelect(email)}
      className={clsx(
        'w-full text-left px-3 py-3 border-b transition-all',
        selected
          ? 'border-l-2 border-l-[#1461d2]'
          : 'border-l-2 border-l-transparent hover:border-l-slate-600',
      )}
      style={{
        borderBottomColor: 'var(--border-subtle)',
        background: selected
          ? 'rgba(20,97,210,0.12)'
          : !email.isRead
            ? 'rgba(20,97,210,0.04)'
            : 'transparent',
      }}
      onMouseEnter={e => { if (!selected) e.currentTarget.style.background = 'var(--surface-hover)' }}
      onMouseLeave={e => { if (!selected) e.currentTarget.style.background = !email.isRead ? 'rgba(20,97,210,0.04)' : 'transparent' }}
    >
      <div className="flex items-start gap-2.5">
        {/* Sender avatar */}
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mt-0.5"
          style={{ background: color, opacity: email.isRead ? 0.7 : 1 }}
        >
          {senderInitial(email)}
        </div>

        <div className="flex-1 min-w-0">
          {/* Sender + date row */}
          <div className="flex items-center justify-between mb-0.5">
            <span className={clsx(
              'text-xs truncate min-w-0',
              email.isRead ? 'text-slate-300 font-normal' : 'text-white font-semibold'
            )}>
              {email.sender?.name || email.sender?.address || 'Unknown'}
            </span>
            <div className="flex items-center gap-1.5 flex-shrink-0 ml-1">
              {email.hasAttachments && <Paperclip size={11} className="text-slate-500" />}
              {!email.isRead && (
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--avatar-accent)' }} />
              )}
              <span className="text-[10px] text-slate-400">{date}</span>
            </div>
          </div>

          {/* Subject */}
          <p className={clsx(
            'text-xs truncate mb-0.5',
            email.isRead ? 'text-slate-400' : 'text-slate-100 font-medium'
          )}>
            {email.subject || '(no subject)'}
          </p>

          {/* Preview */}
          <p className="text-xs text-slate-500 truncate leading-relaxed">
            {email.bodyPreview}
          </p>
        </div>
      </div>
    </button>
  )
}
