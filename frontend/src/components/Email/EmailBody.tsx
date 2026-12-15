import type { Email } from '../../types'

export default function EmailBody({ email }: { email: Pick<Email, 'bodyContent' | 'bodyContentType'> }) {
  if (email.bodyContentType === 'html') {
    return (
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
    )
  }
  return (
    <pre className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed font-sans">
      {email.bodyContent}
    </pre>
  )
}
