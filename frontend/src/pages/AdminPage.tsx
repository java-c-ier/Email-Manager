import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Server, Users, ShieldCheck, AlertTriangle } from 'lucide-react'
import Topbar from '../components/Layout/Topbar'
import MailboxesTab from '../components/Admin/MailboxesTab'
import UsersTab from '../components/Admin/UsersTab'
import AccessTab from '../components/Admin/AccessTab'
import ErrorLogsTab from '../components/Admin/ErrorLogsTab'
import { clsx } from 'clsx'

const TABS = [
  { key: 'mailboxes', label: 'Mailboxes', icon: Server },
  { key: 'users',     label: 'Users',     icon: Users },
  { key: 'access',    label: 'Access',    icon: ShieldCheck },
  { key: 'errors',    label: 'Error Logs', icon: AlertTriangle },
] as const

type TabKey = (typeof TABS)[number]['key']

export default function AdminPage() {
  const navigate = useNavigate()
  const { tab } = useParams<{ tab?: string }>()
  const activeTab: TabKey = TABS.some(t => t.key === tab) ? (tab as TabKey) : 'mailboxes'

  const setActiveTab = (key: TabKey) => navigate(`/admin/${key}`)

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ background: 'var(--navy-900)' }}>
      <Topbar />
      <div className="flex flex-1 overflow-hidden">
        {/* Left nav */}
        <aside
          className="w-52 flex-shrink-0 flex flex-col p-3 gap-0.5"
          style={{
            background: 'var(--navy-800)',
            borderRight: '1px solid rgba(20,97,210,0.1)',
          }}
        >
          <button
            onClick={() => navigate('/inbox')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white transition-colors mb-4"
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = '')}
          >
            <ArrowLeft size={14} /> Back to inbox
          </button>

          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest px-3 mb-1">Admin Panel</p>

          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={clsx(
                'flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all text-xs font-medium',
                activeTab === key
                  ? 'text-slate-100'
                  : 'text-slate-400 hover:text-white'
              )}
              style={activeTab === key ? {
                background: 'rgba(20,97,210,0.15)',
                border: '1px solid rgba(20,97,210,0.25)',
              } : { border: '1px solid transparent' }}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6">
          {activeTab === 'mailboxes' && <MailboxesTab />}
          {activeTab === 'users'     && <UsersTab />}
          {activeTab === 'access'    && <AccessTab />}
          {activeTab === 'errors'    && <ErrorLogsTab />}
        </main>
      </div>
    </div>
  )
}
