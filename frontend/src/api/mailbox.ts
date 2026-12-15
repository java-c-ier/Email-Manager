import api from './axios'
import type { ApiResponse, Email, MailboxConfig, PagedResponse } from '../types'

export const getAccessibleMailboxes = async (): Promise<MailboxConfig[]> => {
  const { data } = await api.get<ApiResponse<MailboxConfig[]>>('/mailbox/accessible')
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const listEmails = async (
  mailboxConfigId: string,
  folder = 'inbox',
  nextLink?: string,
  size = 20,
  search?: string
): Promise<PagedResponse<Email>> => {
  const params: Record<string, string | number> = { folder, size }
  if (nextLink) params.nextLink = nextLink
  if (search) params.search = search
  const { data } = await api.get<ApiResponse<PagedResponse<Email>>>(
    `/mailbox/${mailboxConfigId}/emails`,
    { params }
  )
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const getEmail = async (mailboxConfigId: string, messageId: string): Promise<Email> => {
  const { data } = await api.get<ApiResponse<Email>>(
    `/mailbox/${mailboxConfigId}/emails/${messageId}`
  )
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const threadQueryKey = (mailboxConfigId: string, messageId: string) => ['thread', mailboxConfigId, messageId]
/** Keeps a prefetched thread from being fetched again when the thread component mounts. */
export const THREAD_STALE_MS = 60_000

export const getThread = async (mailboxConfigId: string, messageId: string): Promise<Email[]> => {
  const { data } = await api.get<ApiResponse<Email[]>>(
    `/mailbox/${mailboxConfigId}/emails/${messageId}/thread`
  )
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const markRead =async (mailboxConfigId: string, messageId: string): Promise<void> => {
  await api.patch(`/mailbox/${mailboxConfigId}/emails/${messageId}/mark-read`)
}

export const markUnread = async (mailboxConfigId: string, messageId: string): Promise<void> => {
  await api.patch(`/mailbox/${mailboxConfigId}/emails/${messageId}/mark-unread`)
}

export const deleteEmail = async (mailboxConfigId: string, messageId: string): Promise<void> => {
  await api.delete(`/mailbox/${mailboxConfigId}/emails/${messageId}`)
}
