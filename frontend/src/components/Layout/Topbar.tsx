import { useRef, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, Settings, LogOut, Sun, Moon, ChevronDown, Shield, KeyRound } from 'lucide-react'
import { flushSync } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../store/auth'
import { useThemeStore } from '../../store/theme'
import ChangePasswordModal from '../ui/ChangePasswordModal'

interface TopbarProps {
  onAdminClick?: () => void
}

export default function Topbar({ onAdminClick }: TopbarProps) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { fullName, isAdmin, logout } = useAuthStore()
  const { theme, toggle } = useThemeStore()
  const isDark = theme === 'dark'
  const [open, setOpen] = useState(false)
  const [showChangePw, setShowChangePw] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  const handleLogout = () => {
    logout()
    qc.clear()
    navigate('/login')
  }

  const smoothToggle = () => {
    if (!document.startViewTransition) { toggle(); return }
    document.startViewTransition(() => { flushSync(() => { toggle() }) })
  }

  const initials = fullName
    ? fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : '?'

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
  <>
    <header
      className="h-14 flex items-center justify-between px-5 flex-shrink-0"
      style={{
        background: 'var(--navy-800)',
        borderBottom: '1px solid rgba(20,97,210,0.1)',
        boxShadow: '0 1px 0 rgba(0,0,0,0.1)',
        zIndex: 40,
        position: 'relative',
      }}
    >
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--avatar-accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.25)' }}
        >
          <Mail size={16} className="text-white" />
        </div>
        <span className="font-semibold text-sm tracking-tight" style={{ color: 'var(--text-primary)' }}>
          Email Manager
        </span>
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>|</span>
        <span className="text-xs" style={{ color: 'var(--text-primary)' }}>Made by Jimut</span>
      </div>

      {/* Right side: theme toggle + profile */}
      <div className="flex items-center gap-2">

      {/* Theme toggle */}
      <button
        onMouseDown={(e) => { e.preventDefault(); smoothToggle() }}
        className="flex items-center justify-center w-8 h-8 rounded-lg transition-all"
        style={{ color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'rgba(20,97,210,0.3)' }}
        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDark ? <Sun size={14} style={{ color: 'var(--text-primary)' }} /> : <Moon size={14} style={{ color: '#1461d2' }} />}
      </button>

      {/* Profile trigger */}
      <div ref={cardRef} className="relative">
        <button
          onClick={() => setOpen(v => !v)}
          className="flex items-center gap-2 px-2 py-1.5 rounded-xl transition-all"
          style={{
            border: open ? '1px solid rgba(20,97,210,0.3)' : '1px solid transparent',
            background: open ? 'rgba(20,97,210,0.08)' : 'transparent',
          }}
          onMouseEnter={e => { if (!open) { e.currentTarget.style.background = 'rgba(20,97,210,0.05)'; e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)' } }}
          onMouseLeave={e => { if (!open) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent' } }}
        >
          {/* Avatar */}
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
            style={{ background: 'var(--avatar-accent)', boxShadow: '0 2px 8px rgba(20,97,210,0.25)' }}
          >
            {initials}
          </div>
          <span className="text-xs font-medium hidden sm:block" style={{ color: 'var(--text-primary)' }}>
            {fullName?.split(' ')[0]}
          </span>
          <ChevronDown
            size={13}
            style={{
              color: 'var(--text-muted)',
              transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease',
            }}
          />
        </button>

        {/* Profile card dropdown */}
        {open && (
          <div
            className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-2xl overflow-hidden"
            style={{
              background: 'var(--navy-800)',
              border: '1px solid rgba(20,97,210,0.15)',
              boxShadow: '0 20px 48px rgba(0,0,0,0.4), 0 0 0 1px rgba(20,97,210,0.08)',
              zIndex: 100,
              animation: 'profileCardIn 0.15s ease',
            }}
          >
            <style>{`
              @keyframes profileCardIn {
                from { opacity: 0; transform: translateY(-6px) scale(0.97); }
                to   { opacity: 1; transform: translateY(0)  scale(1); }
              }
            `}</style>

            {/* User info header */}
            <div className="px-4 py-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                  style={{ background: 'var(--avatar-accent)', boxShadow: '0 4px 12px rgba(20,97,210,0.25)' }}
                >
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{fullName}</p>
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md mt-0.5"
                    style={
                      isAdmin()
                        ? { background: 'rgba(20,97,210,0.12)', color: 'var(--accent)', border: '1px solid rgba(20,97,210,0.2)' }
                        : { background: 'rgba(20,97,210,0.08)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }
                    }
                  >
                    {isAdmin() && <Shield size={9} />}
                    {isAdmin() ? 'Admin' : 'User'}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-2 space-y-0.5">
              {/* Admin panel */}
              {isAdmin() && (
                <button
                  onClick={() => { setOpen(false); onAdminClick?.() }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-all"
                  style={{ color: 'var(--text-secondary)' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,97,210,0.08)'; e.currentTarget.style.color = 'var(--badge-blue)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-secondary)' }}
                >
                  <Settings size={14} />
                  Admin Panel
                </button>
              )}
              {/* Change password — available to all users */}
              <button
                onClick={() => { setOpen(false); setShowChangePw(true) }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-all"
                style={{ color: 'var(--text-secondary)' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,97,210,0.08)'; e.currentTarget.style.color = 'var(--badge-blue)' }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-secondary)' }}
              >
                <KeyRound size={14} />
                Change password
              </button>
            </div>

            {/* Sign out */}
            <div className="p-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <button
                onClick={() => { setOpen(false); handleLogout() }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-all"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; e.currentTarget.style.color = '#f87171' }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-muted)' }}
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
      </div>
    </header>

    {showChangePw && <ChangePasswordModal onClose={() => setShowChangePw(false)} />}
  </>
  )
}
