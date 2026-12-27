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
  search?: string,
  from?: string,
  to?: string,
  read?: boolean
): Promise<PagedResponse<Email>> => {
  const params: Record<string, string | number | boolean> = { folder, size }
  if (nextLink) params.nextLink = nextLink
  if (search) params.search = search
  if (from) params.from = from
  if (to) params.to = to
  if (read !== undefined) params.read = read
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

/**
 * Starts a native browser download of one attachment, fetched straight from the mailbox at click time.
 * The backend hands out a short-lived single-use link (the browser's download can't send our auth header);
 * the browser then streams the file itself, so it starts immediately and shows its own progress.
 */
export const downloadAttachment = async (
  mailboxConfigId: string,
  messageId: string,
  att: { ref: string; name: string; contentType: string },
  onError: (message: string) => void
): Promise<void> => {
  const { data } = await api.post<ApiResponse<{ url: string }>>(
    `/mailbox/${mailboxConfigId}/emails/${messageId}/attachment-link`,
    null,
    { params: { ref: att.ref, name: att.name, contentType: att.contentType } }
  )
  if (!data.success) throw new Error(data.error)

  // A hidden iframe keeps the page in place. A real download never fires `load`; an error response (JSON) does.
  const iframe = document.createElement('iframe')
  iframe.style.display = 'none'
  iframe.onload = () => {
    try {
      const body = JSON.parse(iframe.contentDocument?.body?.innerText ?? '')
      if (body && body.success === false) onError(body.error || 'Download failed')
    } catch { /* empty or unreadable document — nothing to report */ }
  }
  iframe.src = (api.defaults.baseURL ?? '') + data.data!.url
  document.body.appendChild(iframe)
  setTimeout(() => iframe.remove(), 120_000)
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
