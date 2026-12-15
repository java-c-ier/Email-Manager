export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  errorCode?: string
  timestamp: string
}

export interface LoginResponse {
  token: string
  username: string
  fullName: string
  role: string
  expiresIn: number
}

export interface User {
  id: string
  username: string
  email: string
  fullName: string
  role: 'Admin' | 'User'
  status: string
  createdDate: string
}

export type MailboxProvider = 'AZURE' | 'GMAIL'

export interface MailboxConfig {
  id: string
  provider: MailboxProvider
  configName: string
  mailboxEmail: string
  clientId: string
  clientSecret?: string
  tenantId: string
  tokenUrl: string
  graphBaseUrl: string
  status: string
  sortOrder: number
  createdDate: string
  updatedDate: string
  // present only for non-admin users; undefined = full access (admin)
  canMarkUnread?: boolean
  canDelete?: boolean
}

export interface MailboxAccess {
  userId: string
  mailboxConfigId: string
  canRead: boolean
  canMarkUnread: boolean
}

export interface EmailSender {
  name: string
  address: string
}

export interface EmailRecipient {
  name: string
  address: string
}

export interface EmailAttachment {
  ref: string
  name: string
  contentType: string
  size: number
}

export interface Email {
  id: string
  subject: string
  bodyPreview: string
  bodyContent: string
  bodyContentType: 'html' | 'text'
  isRead: boolean
  receivedDateTime: string
  sentDateTime: string
  sender: EmailSender
  toRecipients: EmailRecipient[]
  ccRecipients?: EmailRecipient[]
  hasAttachments: boolean
  attachments?: EmailAttachment[]
  importance: string
  webLink: string
}

export interface PagedResponse<T> {
  items: T[]
  nextLink: string | null
  count: number
  totalCount: number | null
  unreadCount: number | null
}

export interface ErrorLog {
  id: string
  mailboxConfigId: string
  mailboxName: string
  errorCode: string
  errorType: string
  message: string
  stackTrace: string
  operation: string
  triggeredBy: string
  resolved: boolean
  createdDate: string
}

export interface CreateUserRequest {
  username: string
  email: string
  password: string
  fullName: string
  role: string
}

export interface UpdateUserRequest {
  email?: string
  fullName?: string
  password?: string
  status?: string
  role?: string
}

export interface MailboxConfigRequest {
  provider: MailboxProvider
  mailboxEmail: string
  clientId?: string
  clientSecret: string
  tenantId?: string
  status?: string
}

export interface AccessGrantRequest {
  userId: string
  mailboxConfigId: string
  canRead: boolean
  canMarkUnread: boolean
  canDelete: boolean
}
