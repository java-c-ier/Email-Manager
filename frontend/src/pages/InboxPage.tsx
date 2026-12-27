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

/** Remembers the open mailbox across page refreshes. */
const LAST_MAILBOX_KEY = 'em-last-mailbox'

export default function InboxPage() {
  const navigate = useNavigate()

  const [selectedMailboxId, setSelectedMailboxId] = useState<string | null>(null)
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null)
  const [listIsFetching, setListIsFetching] = useState(false)
  const [providerFilter, setProviderFilter] = useState<MailboxProvider>('AZURE')

  const listRefetchRef = useRef<(() => void) | null>(null)
  const listRefetchFnRef = useRef<(() => Promise<unknown>) | null>(null)

  const { data: mailboxes = [], isFetching: mailboxesFetching } = useQuery({
    queryKey: ['accessible-mailboxes'],
    queryFn: getAccessibleMailboxes,
  })

  const firstOfProvider = useCallback((provider: MailboxProvider) => {
    return mailboxes.filter(mb => (mb.provider ?? 'AZURE') === provider)[0] ?? null
  }, [mailboxes])

  // Reopen the last mailbox, else the first one — wait for fresh server data (not stale cache)
  const initialized = useRef(false)
  useEffect(() => {
    if (mailboxes.length > 0 && !mailboxesFetching && !initialized.current) {
      initialized.current = true
      // A saved mailbox that was deleted or is no longer accessible falls back to the first one
      const lastId = localStorage.getItem(LAST_MAILBOX_KEY)
      const mailbox = mailboxes.find(mb => mb.id === lastId) ?? firstOfProvider(providerFilter)
      if (mailbox) {
        setProviderFilter(mailbox.provider ?? 'AZURE')
        setSelectedMailboxId(mailbox.id)
      }
    }
  }, [mailboxes, mailboxesFetching])

  useEffect(() => {
    if (selectedMailboxId) localStorage.setItem(LAST_MAILBOX_KEY, selectedMailboxId)
  }, [selectedMailboxId])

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

  // Derive per-mailbox permissions. canMarkUnread is undefined for admins (full access → true).
  const selectedMailbox = mailboxes.find(mb => mb.id === selectedMailboxId)
  const access = {
    canRead: true,
    canMarkUnread: selectedMailbox?.canMarkUnread ?? true,
    canDelete: selectedMailbox?.canDelete ?? true,
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ background: 'var(--navy-900)' }}>
      <Topbar onAdminClick={() => navigate('/admin')} />

      <Sidebar
        mailboxes={mailboxes}
        selectedId={selectedMailboxId}
        onSelect={handleMailboxSelect}
        providerFilter={providerFilter}
        onProviderFilterChange={handleProviderFilterChange}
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
