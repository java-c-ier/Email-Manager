import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { useToastStore } from '../../store/toast'

export default function Toast() {
  const { message, clear } = useToastStore()
  const [visible, setVisible] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const dismiss = useCallback(() => {
    setLeaving(true)
    timerRef.current = setTimeout(() => { setVisible(false); clear() }, 280)
  }, [clear])

  useEffect(() => {
    if (!message) return
    if (timerRef.current) clearTimeout(timerRef.current)
    setLeaving(false)
    setVisible(true)
    timerRef.current = setTimeout(dismiss, 3000)
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [message, dismiss])

  if (!visible) return null

  return (
    <div
      className="fixed top-4 right-4 z-[200] flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-red-300 shadow-2xl"
      style={{
        background: 'rgba(30,10,10,0.95)',
        border: '1px solid rgba(239,68,68,0.3)',
        minWidth: '300px',
        maxWidth: '500px',
        boxShadow: '0 20px 48px rgba(0,0,0,0.6), 0 0 0 1px rgba(239,68,68,0.15)',
        animation: `${leaving ? 'toast-out' : 'toast-in'} 0.28s cubic-bezier(0.16,1,0.3,1) forwards`,
      }}
    >
      <AlertTriangle size={15} className="text-red-500 flex-shrink-0" />
      <span className="flex-1 text-xs leading-relaxed">{message}</span>
      <button onClick={dismiss} className="text-red-600 hover:text-red-300 transition-colors ml-1 flex-shrink-0">
        <X size={14} />
      </button>
    </div>
  )
}
