import { useState, useRef, useEffect } from 'react'
import { ChevronDown } from 'lucide-react'

interface SelectOption { value: string; label: string }

interface CustomSelectProps {
  value: string
  onChange: (v: string) => void
  options: SelectOption[]
  placeholder?: string
  style?: React.CSSProperties
  className?: string
  disabledValues?: string[]
}

export default function CustomSelect({ value, onChange, options, placeholder = 'Select…', style, className, disabledValues = [] }: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find(o => o.value === value)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className={`relative ${className ?? ''}`} style={style}>
      <style>{`
        @keyframes customSelectIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between gap-2 pl-3 pr-2 py-2 rounded-lg text-xs font-medium transition-[border-color,box-shadow]"
        style={{
          background: 'var(--navy-700)',
          color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
          border: open ? '1px solid rgba(20,97,210,0.4)' : '1px solid var(--border-accent)',
          boxShadow: open ? '0 0 0 2px rgba(20,97,210,0.12)' : 'none',
        }}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          size={11}
          style={{
            color: 'var(--text-muted)',
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        />
      </button>

      {open && (
        <div
          className="absolute left-0 top-[calc(100%+5px)] z-50 rounded-xl w-full"
          style={{
            background: 'var(--navy-800)',
            border: '1px solid var(--border-accent)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.35)',
            maxHeight: '220px',
            overflowY: 'auto',
            animation: 'customSelectIn 0.15s cubic-bezier(0.16,1,0.3,1)',
          }}
        >
          <div className="p-1">
            {options.map(o => {
              const isDisabled = disabledValues.includes(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => { if (!isDisabled) { onChange(o.value); setOpen(false) } }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium"
                  style={{
                    color: isDisabled ? 'var(--text-muted)' : o.value === value ? 'rgb(20,97,210)' : 'var(--text-secondary)',
                    background: o.value === value ? 'rgba(20,97,210,0.12)' : 'transparent',
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                    opacity: isDisabled ? 0.45 : 1,
                  }}
                  onMouseEnter={e => { if (!isDisabled && o.value !== value) { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)' } }}
                  onMouseLeave={e => { if (!isDisabled && o.value !== value) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)' } }}
                >
                  {o.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
