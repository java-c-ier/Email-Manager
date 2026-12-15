import { File, FileArchive, FileImage, FileSpreadsheet, FileText } from 'lucide-react'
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

export default function AttachmentChip({ attachment }: { attachment: EmailAttachment }) {
  const { Icon, color } = kindOf(attachment)
  const size = formatSize(attachment.size)
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs max-w-[260px]"
      style={{ border: '1px solid var(--border-subtle)', background: 'var(--navy-700)' }}
      title={size ? `${attachment.name} (${size})` : attachment.name}
    >
      <Icon size={14} style={{ color, flexShrink: 0 }} />
      <span className="truncate text-slate-300">{attachment.name}</span>
      {size && <span className="text-slate-600 flex-shrink-0">{size}</span>}
    </span>
  )
}
