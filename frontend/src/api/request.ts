import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { message } from 'antd'
import { useAuthStore } from '@/stores'

const service: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 请求拦截器：自动附带 JWT
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().token
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    console.error('请求错误:', error)
    return Promise.reject(error)
  }
)

// 响应拦截器：解包 + 401 跳登录
service.interceptors.response.use(
  (response: AxiosResponse) => {
    return response.data
  },
  (error) => {
    if (error.code === 'ECONNABORTED') {
      message.error('请求超时，请稍后重试')
    } else if (error.response) {
      const status = error.response.status
      const detail = error.response.data?.message || error.response.data?.detail || ''
      switch (status) {
        case 400:
          message.error(`请求参数错误: ${detail}`)
          break
        case 401:
          message.error('登录已失效，请重新登录')
          useAuthStore.getState().clear()
          if (window.location.pathname !== '/login') {
            window.location.href = '/login'
          }
          break
        case 403:
          message.error(`没有权限访问: ${detail}`)
          break
        case 404:
          message.error('请求的资源不存在')
          break
        case 500:
          message.error(`服务器内部错误: ${detail}`)
          break
        case 502:
          message.error(`远程服务错误: ${detail}`)
          break
        default:
          message.error(`请求失败: ${status} - ${detail}`)
      }
    } else {
      message.error('网络连接失败，请检查网络或确认后端服务已启动')
    }
    return Promise.reject(error)
  }
)

const request = {
  get: <T>(url: string, config?: AxiosRequestConfig): Promise<T> =>
    service.get(url, config) as Promise<T>,

  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> =>
    service.post(url, data, config) as Promise<T>,

  put: <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> =>
    service.put(url, data, config) as Promise<T>,

  patch: <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> =>
    service.patch(url, data, config) as Promise<T>,

  delete: <T>(url: string, config?: AxiosRequestConfig): Promise<T> =>
    service.delete(url, config) as Promise<T>,
}

export { service as axiosInstance, request }
export default request
