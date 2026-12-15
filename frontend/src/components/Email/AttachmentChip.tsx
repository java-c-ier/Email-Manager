import { useState } from 'react'
import { File, FileArchive, FileImage, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { downloadAttachment } from '../../api/mailbox'
import { useToastStore } from '../../store/toast'
import type { EmailAttachment } from '../../types'

function kindOf(a: EmailAttachment) {
  const ext = a.name.includes('.') ? a.name.split('.').pop()!.toLowerCase() : ''
  const type = (a.contentType || '').toLowerCase()
  if (type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'tif', 'tiff'].includes(ext))
    return { Icon: FileImage, color: '#a855f7' }
  if (type === 'application/pdf' || ext === 'pdf')
    return { Icon: FileText, color: '#ef4444' }
  if (ext === 'csv' || type === 'text/csv')
    return { Icon: FileSpreadsheet, color: '#22c55e' }
  if (['xls', 'xlsx', 'xlsm', 'xlsb'].includes(ext) || type.includes('spreadsheet') || type.includes('ms-excel'))
    return { Icon: FileSpreadsheet, color: '#16a34a' }
  if (['doc', 'docx', 'dot', 'dotx', 'rtf'].includes(ext) || type.includes('wordprocessing') || type === 'application/msword')
    return { Icon: FileText, color: '#2563eb' }
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(ext) || type.includes('zip') || type.includes('compressed'))
    return { Icon: FileArchive, color: '#f59e0b' }
  return { Icon: File, color: '#64748b' }
}

function formatSize(bytes: number) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Attachment chip. Clicking it downloads the file straight from the mailbox at that moment. */
export default function AttachmentChip({ attachment, mailboxConfigId, messageId }: {
  attachment: EmailAttachment
  mailboxConfigId: string
  messageId: string
}) {
  const { Icon, color } = kindOf(attachment)
  const size = formatSize(attachment.size)
  const [downloading, setDownloading] = useState(false)
  const showToast = useToastStore((s) => s.show)

  const handleClick = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      await downloadAttachment(mailboxConfigId, messageId, attachment, (msg) =>
        showToast(`Could not download ${attachment.name}: ${msg}`))
    } catch (e) {
      showToast(`Could not download ${attachment.name}: ${(e as Error).message}`)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={downloading}
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs max-w-[260px] cursor-pointer transition-colors disabled:cursor-wait"
      style={{ border: '1px solid var(--border-subtle)', background: 'var(--navy-700)' }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = 'rgba(20,97,210,0.8)'
        e.currentTarget.style.background = 'rgba(20,97,210,0.16)'
        e.currentTarget.style.boxShadow = '0 0 0 2px rgba(20,97,210,0.18), 0 2px 10px rgba(20,97,210,0.25)'
      }}
      onMouseLeave={e => {
        // restore the base values explicitly — clearing them would also wipe the inline base style above
        e.currentTarget.style.borderColor = 'var(--border-subtle)'
        e.currentTarget.style.background = 'var(--navy-700)'
        e.currentTarget.style.boxShadow = 'none'
      }}
      title={`Download ${attachment.name}${size ? ` (${size})` : ''}`}
    >
      {downloading
        ? <Loader2 size={14} className="animate-spin text-[#1461d2] flex-shrink-0" />
        : <Icon size={14} style={{ color, flexShrink: 0 }} />}
      <span className="truncate text-slate-300">{attachment.name}</span>
      {size && <span className="text-slate-600 flex-shrink-0">{size}</span>}
    </button>
  )
}
