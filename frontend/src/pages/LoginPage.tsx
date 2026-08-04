import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { login } from '../api/auth'
import { useAuthStore } from '../store/auth'
import { repeatKey } from '../utils/input'

export default function LoginPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const setAuth = useAuthStore((s) => s.setAuth)

  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await login(usernameRef.current?.value ?? '', passwordRef.current?.value ?? '')
      qc.clear()
      setAuth(res.token, res.username, res.fullName, res.role)
      navigate('/inbox')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: 'var(--navy-950)' }}
    >
      {/* Background blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-20 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #1461d2 0%, transparent 70%)', filter: 'blur(80px)' }} />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-10 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #1461d2 0%, transparent 70%)', filter: 'blur(80px)' }} />

      <div className="w-full max-w-sm relative z-10 px-4">
        {/* Logo */}
        <div className="flex items-center gap-3 justify-center mb-8">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg"
            style={{ background: 'var(--accent)' }}
          >
            <Mail size={22} className="text-white" />
          </div>
          <span className="text-xl font-semibold text-white tracking-tight">Email Manager</span>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl p-8 shadow-2xl"
          style={{
            background: 'var(--navy-800)',
            backdropFilter: 'blur(24px)',
            border: '1px solid var(--border-accent)',
            boxShadow: '0 32px 80px rgba(0,0,0,0.4)',
          }}
        >
          <h1 className="text-lg font-semibold text-white mb-1">Welcome back</h1>
          <p className="text-sm text-slate-400 mb-6">Sign in to your account to continue</p>

          {error && (
            <div className="mb-5 px-4 py-3 rounded-xl border border-red-500/25 text-red-400 text-sm flex items-start gap-2.5"
              style={{ background: 'rgba(239,68,68,0.08)' }}>
              <span className="mt-0.5 flex-shrink-0">⚠</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Username</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  ref={usernameRef}
                  type="text"
                  required
                  autoFocus
                  className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-100 outline-none transition-[border-color,box-shadow]"
                  style={{
                    background: 'var(--navy-700)',
                    border: '1px solid rgba(20,97,210,0.15)',
                  }}
                  onKeyDown={repeatKey}
                  onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }}
                  placeholder="Enter your username"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  ref={passwordRef}
                  type={showPass ? 'text' : 'password'}
                  required
                  className="w-full rounded-xl pl-9 pr-10 py-2.5 text-sm text-slate-100 outline-none transition-[border-color,box-shadow]"
                  style={{
                    background: 'var(--navy-700)',
                    border: '1px solid rgba(20,97,210,0.15)',
                  }}
                  onKeyDown={repeatKey}
                  onFocus={e => { e.currentTarget.style.borderColor = '#1461d2'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(20,97,210,0.15)' }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(20,97,210,0.15)'; e.currentTarget.style.boxShadow = 'none' }}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-60 disabled:cursor-not-allowed mt-2"
              style={{
                background: 'var(--accent)',
                boxShadow: '0 8px 24px rgba(20,97,210,0.35)',
              }}
              onMouseEnter={e => !loading && (e.currentTarget.style.boxShadow = '0 12px 32px rgba(20,97,210,0.5)')}
              onMouseLeave={e => (e.currentTarget.style.boxShadow = '0 8px 24px rgba(20,97,210,0.35)')}
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
