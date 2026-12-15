import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getThread } from '../../api/mailbox'
import MessageCard from './MessageCard'

/** Earlier messages of the opened mail's conversation, oldest first, rendered as full messages. */
export default function EmailThread({ mailboxConfigId, emailId, onLoaded }: {
  mailboxConfigId: string
  emailId: string
  onLoaded?: () => void
}) {
  const { data: thread } = useQuery({
    queryKey: ['thread', mailboxConfigId, emailId],
    queryFn: () => getThread(mailboxConfigId, emailId),
    enabled: !!emailId,
    retry: false,
    refetchOnWindowFocus: false,
  })

  // Runs after the cards are in the DOM so the caller can scroll the opened mail into view.
  useEffect(() => {
    if (thread && thread.length > 0) onLoaded?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread])

  // Failures and single-message conversations render nothing.
  if (!thread || thread.length === 0) return null

  return (
    <div className="space-y-3 mb-3">
      {thread.map(m => <MessageCard key={m.id} email={m} />)}
    </div>
  )
}
