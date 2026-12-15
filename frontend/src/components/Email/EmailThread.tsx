import { useQuery } from '@tanstack/react-query'
import { getThread, threadQueryKey, THREAD_STALE_MS } from '../../api/mailbox'
import MessageCard from './MessageCard'

/** Earlier messages of the opened mail's conversation, newest first (same order as the mailbox). */
export default function EmailThread({ mailboxConfigId, emailId }: { mailboxConfigId: string; emailId: string }) {
  const { data: thread } = useQuery({
    queryKey: threadQueryKey(mailboxConfigId, emailId),
    queryFn: () => getThread(mailboxConfigId, emailId),
    staleTime: THREAD_STALE_MS,
    enabled: !!emailId,
    retry: false,
    refetchOnWindowFocus: false,
  })

  // Failures and single-message conversations render nothing.
  if (!thread || thread.length === 0) return null

  // API returns oldest first
  return <>{[...thread].reverse().map(m => <MessageCard key={m.id} email={m} mailboxConfigId={mailboxConfigId} />)}</>
}
