import api from './axios'
import type {
  ApiResponse,
  AccessGrantRequest,
  ErrorLog,
  MailboxConfig,
  MailboxConfigRequest,
  User,
  CreateUserRequest,
  UpdateUserRequest,
} from '../types'

// Mailboxes
export const adminListMailboxes = async (): Promise<MailboxConfig[]> => {
  const { data } = await api.get<ApiResponse<MailboxConfig[]>>('/admin/mailboxes')
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminCreateMailbox = async (req: MailboxConfigRequest): Promise<MailboxConfig> => {
  const { data } = await api.post<ApiResponse<MailboxConfig>>('/admin/mailboxes', req)
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminUpdateMailbox = async (id: string, req: MailboxConfigRequest): Promise<MailboxConfig> => {
  const { data } = await api.put<ApiResponse<MailboxConfig>>(`/admin/mailboxes/${id}`, req)
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminDeleteMailbox = async (id: string): Promise<void> => {
  await api.delete(`/admin/mailboxes/${id}`)
}

// Users
export const adminListUsers = async (): Promise<User[]> => {
  const { data } = await api.get<ApiResponse<User[]>>('/admin/users')
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminCreateUser = async (req: CreateUserRequest): Promise<User> => {
  const { data } = await api.post<ApiResponse<User>>('/admin/users', req)
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminUpdateUser = async (id: string, req: UpdateUserRequest): Promise<User> => {
  const { data } = await api.put<ApiResponse<User>>(`/admin/users/${id}`, req)
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminDeleteUser = async (id: string): Promise<void> => {
  await api.delete(`/admin/users/${id}`)
}

// Access
export const adminGrantAccess = async (req: AccessGrantRequest): Promise<void> => {
  await api.post('/admin/access', req)
}

export const adminRevokeAccess = async (userId: string, mailboxConfigId: string): Promise<void> => {
  await api.delete('/admin/access', { params: { userId, mailboxConfigId } })
}

export const adminGetUserMailboxes = async (userId: string): Promise<MailboxConfig[]> => {
  const { data } = await api.get<ApiResponse<MailboxConfig[]>>(`/admin/access/user/${userId}`)
  if (!data.success) throw new Error(data.error)
  return data.data!
}

// Errors
export const adminGetErrors = async (page = 0, size = 50): Promise<ErrorLog[]> => {
  const { data } = await api.get<ApiResponse<ErrorLog[]>>('/admin/errors', { params: { page, size } })
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminGetMailboxErrors = async (mailboxId: string, page = 0, size = 50): Promise<ErrorLog[]> => {
  const { data } = await api.get<ApiResponse<ErrorLog[]>>(`/admin/errors/mailbox/${mailboxId}`, { params: { page, size } })
  if (!data.success) throw new Error(data.error)
  return data.data!
}

export const adminResolveError = async (errorId: string): Promise<void> => {
  await api.patch(`/admin/errors/${errorId}/resolve`)
}

export const adminReorderMailboxes = async (items: { id: string; sortOrder: number }[]): Promise<void> => {
  await api.put('/admin/mailboxes/reorder', { items })
}
