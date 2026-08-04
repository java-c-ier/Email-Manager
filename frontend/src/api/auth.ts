import api from './axios'
import type { ApiResponse, LoginResponse } from '../types'

export const login = async (username: string, password: string): Promise<LoginResponse> => {
  const { data } = await api.post<ApiResponse<LoginResponse>>('/auth/login', { username, password })
  if (!data.success || !data.data) throw new Error(data.error || 'Login failed')
  return data.data
}
