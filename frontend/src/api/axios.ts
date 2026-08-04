import axios from 'axios'
import { useAuthStore } from '../store/auth'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/email-backend',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    if (status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    // Extract backend error message so callers get the real reason, not "Request failed with status code 5xx"
    const backendMsg = error.response?.data?.error
    if (backendMsg) {
      return Promise.reject(new Error(backendMsg))
    }
    return Promise.reject(error)
  }
)

export default api
