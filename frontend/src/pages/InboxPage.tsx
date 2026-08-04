import { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getAccessibleMailboxes } from '../api/mailbox'
import Topbar from '../components/Layout/Topbar'
import Sidebar from '../components/Layout/Sidebar'
import EmailList from '../components/Email/EmailList'
import EmailReader from '../components/Email/EmailReader'
import type { Email, MailboxProvider } from '../types'
import { Mail } from 'lucide-react'

export default function InboxPage() {
  const navigate = useNavigate()

  const [selectedMailboxId, setSelectedMailboxId] = useState<string | null>(null)
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null)
  const [listIsFetching, setListIsFetching] = useState(false)
  const [providerFilter, setProviderFilter] = useState<MailboxProvider>('AZURE')

  const listRefetchRef = useRef<(() => void) | null>(null)
  const listRefetchFnRef = useRef<(() => Promise<unknown>) | null>(null)

  const { data: mailboxes = [] } = useQuery({
    queryKey: ['accessible-mailboxes'],
    queryFn: getAccessibleMailboxes,
  })

  const firstOfProvider = useCallback((provider: MailboxProvider) => {
    try {
      const stored: string[] = JSON.parse(localStorage.getItem('mailbox-tab-order') || '[]')
      const filtered = mailboxes.filter(mb => (mb.provider ?? 'AZURE') === provider)
      const ordered = stored.map(id => filtered.find(m => m.id === id)).filter(Boolean) as typeof filtered
      return (ordered.length ? ordered : filtered)[0] ?? null
    } catch {
      return mailboxes.filter(mb => (mb.provider ?? 'AZURE') === provider)[0] ?? null
    }
  }, [mailboxes])

  // Auto-select first mailbox on initial load
  useEffect(() => {
    if (mailboxes.length > 0 && !selectedMailboxId) {
      const first = firstOfProvider(providerFilter)
      if (first) setSelectedMailboxId(first.id)
    }
  }, [mailboxes, selectedMailboxId, providerFilter, firstOfProvider])

  const handleProviderFilterChange = (f: MailboxProvider) => {
    setProviderFilter(f)
    setSelectedEmail(null)
    const first = firstOfProvider(f)
    setSelectedMailboxId(first?.id ?? null)
  }

  const handleMailboxSelect = (id: string) => {
    setSelectedMailboxId(id)
    setSelectedEmail(null)
  }

  const handleEmailSelect = (email: Email) => {
    setSelectedEmail(email)
  }

  const handleRefetchReady = useCallback((refetch: () => void) => {
    listRefetchRef.current = refetch
  }, [])

  const handleRefetchFnReady = useCallback((refetch: () => Promise<unknown>) => {
    listRefetchFnRef.current = refetch
  }, [])

  const access = { canRead: true, canMarkUnread: true, canDelete: true }

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ background: 'var(--navy-900)' }}>
      <Topbar onAdminClick={() => navigate('/admin')} />

      <Sidebar
        mailboxes={mailboxes}
        selectedId={selectedMailboxId}
        onSelect={handleMailboxSelect}
        providerFilter={providerFilter}
        onProviderFilterChange={handleProviderFilterChange}
        onOrderChange={(orderedIds) => {
          const first = orderedIds
            .map(id => mailboxes.find(m => m.id === id))
            .find((m): m is typeof mailboxes[0] => !!m && (m.provider ?? 'AZURE') === providerFilter)
          if (first && first.id !== selectedMailboxId) {
            setSelectedMailboxId(first.id)
            setSelectedEmail(null)
          }
        }}
      />

      {/* Main content: reader left, list right */}
      <div className="flex flex-1 overflow-hidden">
        {selectedMailboxId ? (
          <>
            {/* Email list — fixed width on the left */}
            <EmailList
              mailboxConfigId={selectedMailboxId}
              selectedEmailId={selectedEmail?.id ?? null}
              onSelect={handleEmailSelect}
              onFetchingChange={setListIsFetching}
              onRefetchReady={handleRefetchReady}
              onRefetchFnReady={handleRefetchFnReady}
              onPageChange={() => setSelectedEmail(null)}
            />

            {/* Email reader — takes remaining space on the right */}
            <div className="flex-1 flex overflow-hidden">
              {selectedEmail ? (
                <EmailReader
                  mailboxConfigId={selectedMailboxId}
                  emailId={selectedEmail.id}
                  access={access}
                  listIsFetching={listIsFetching}
                  listRefetch={listRefetchFnRef.current ?? undefined}
                  onStatusChange={() => setSelectedEmail(null)}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center" style={{ background: 'var(--navy-900)' }}>
                  <Mail size={44} className="text-slate-700 mb-3" />
                  <p className="text-sm text-slate-500">Select an email to read</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center">
            <Mail size={52} className="text-slate-700 mb-3" />
            <p className="text-sm text-slate-500">Select a mailbox to start</p>
          </div>
        )}
      </div>
    </div>
  )
}
