import api from './axios'
import type { ApiResponse, LoginResponse } from '../types'

export const login = async (username: string, password: string): Promise<LoginResponse> => {
  const { data } = await api.post<ApiResponse<LoginResponse>>('/auth/login', { username, password })
  if (!data.success || !data.data) throw new Error(data.error || 'Login failed')
  return data.data
}

export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
  const { data } = await api.post<ApiResponse<null>>('/auth/change-password', { currentPassword, newPassword })
  if (!data.success) throw new Error(data.error || 'Failed to change password')
}
