/**
 * HTTP 客戶端單例：基底 URL、攔截器、Access／Refresh Token 與錯誤委派至 `handleError`。
 * 僅傳輸與認證層；業務邏輯請放在 composable 或 feature 內。
 */
import type { ApiResponse } from '@/core/types'
import type {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'
import axios from 'axios'
import { AppError } from './errors'
import { handleError } from './handlingErrors'

interface RefreshResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

/**
 * 封裝 HTTP 請求類別
 */
class RequestHttp {
  private service: AxiosInstance
  private readonly baseURL: string
  private isRefreshing = false
  private requestsQueue: ((token: string) => void)[] = []

  constructor(config: AxiosRequestConfig) {
    this.baseURL = (config.baseURL as string) || ''
    this.service = axios.create({ ...config, withCredentials: true })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    this.service.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const authStore = useAuthStore()
        // 【向下相容】如果記憶體中有 token，還是可以帶 Header (給舊邏輯或除錯用)
        // 但重整網頁後 token 會是空的，這時就完全依靠瀏覽器自動送 Cookie
        if (authStore.token) {
          config.headers.Authorization = `Bearer ${authStore.token}`
        }
        return config
      },
      (error) => Promise.reject(error),
    )

    this.service.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: AxiosError<ApiResponse>) => this.handleResponseError(error),
    )
  }

  private async handleResponseError(error: AxiosError<ApiResponse>) {
    const authStore = useAuthStore()
    const config = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (!config) return Promise.reject(error)

    if (error.response) {
      const { code } = error.response.data || {}

      if (code === 'AUTH_TOKEN_EXPIRED' && !config._retry) {
        config._retry = true

        if (this.isRefreshing) {
          return new Promise((resolve) => {
            this.requestsQueue.push((token) => {
              config.headers.Authorization = `Bearer ${token}`
              resolve(this.service(config))
            })
          })
        }

        this.isRefreshing = true

        try {
          const { data: res } = await axios.post<ApiResponse<RefreshResponse>>(
            `${this.baseURL}/v1/auth/refresh`,
            {},
            { withCredentials: true },
          )

          const newData = res.data

          authStore.refreshSuccess(newData)

          this.requestsQueue.forEach((cb) => cb(newData.access_token))
          this.requestsQueue = []

          config.headers.Authorization = `Bearer ${newData.access_token}`
          return this.service(config)
        } catch (refreshErr) {
          this.requestsQueue = []
          authStore.logout()
          window.location.href = '/login?expired=1'
          return Promise.reject(refreshErr)
        } finally {
          this.isRefreshing = false
        }
      }
    }

    const handled = handleError(error)
    const appErr = new AppError({
      message: error.response?.data?.message || error.message,
      code: error.response?.data?.code || 'UNKNOWN',
      status: error.response?.status || 0,
      handled, // ← 關鍵：告訴 composable 是否已有全域提示
    })
    return Promise.reject(appErr)
  }

  get<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.service.get(url, config).then((res) => res.data)
  }

  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.service.post(url, data, config).then((res) => res.data)
  }

  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.service.put(url, data, config).then((res) => res.data)
  }

  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.service.patch(url, data, config).then((res) => res.data)
  }

  delete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.service.delete(url, config).then((res) => res.data)
  }
}

const initialBaseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

export default new RequestHttp({
  baseURL: initialBaseURL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})
