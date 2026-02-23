// src/utils/request.ts
import axios from 'axios'
import type {
  AxiosInstance,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
  AxiosResponse,
  AxiosError,
} from 'axios'
import { useAuthStore } from '@/stores/auth'
import { handleError } from './handlingErrors'
import type { ApiResponse } from '@/utils/types'

// 定義換證 API 的回傳結構 (為了在這裡使用)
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
  private isRefreshing = false
  private requestsQueue: ((token: string) => void)[] = []

  constructor(config: AxiosRequestConfig) {
    this.service = axios.create(config)

    // 初始化攔截器
    this.setupInterceptors()
  }

  private setupInterceptors() {
    // 請求攔截：自動帶入 Token
    this.service.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const authStore = useAuthStore()
        if (authStore.token) {
          config.headers.Authorization = `Bearer ${authStore.token}`
        }
        return config
      },
      (error) => Promise.reject(error),
    )

    // 回應攔截：處理錯誤與換證
    this.service.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: AxiosError<ApiResponse>) => this.handleResponseError(error),
    )
  }

  // 統一錯誤處理邏輯
  private async handleResponseError(error: AxiosError<ApiResponse>) {
    const authStore = useAuthStore()
    const config = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (!config) return Promise.reject(error)

    if (error.response) {
      const { code } = error.response.data || {}
      const status = error.response.status
      const message = error.response.data.message

      // 💡 打印 1：確認收到的錯誤資訊
      console.log(`[Axios Error Interceptor] Status: ${status}, Code: ${code}, Msg: ${message}`)

      // ★★★ 處理 Token 過期 ★★★
      if (code === 'AUTH_TOKEN_EXPIRED' && !config._retry) {
        config._retry = true

        if (this.isRefreshing) {
          // 如果正在換證，加入隊列等待
          return new Promise((resolve) => {
            this.requestsQueue.push((token) => {
              config.headers.Authorization = `Bearer ${token}`
              resolve(this.service(config))
            })
          })
        }

        this.isRefreshing = true

        try {
          // 使用原生 axios 進行換證，避免循環呼叫
          const { data: res } = await axios.post<ApiResponse<RefreshResponse>>(
            `${this.getBaseURL()}/v1/auth/refresh`,
            { refresh_token: authStore.refreshToken },
          )

          const newData = res.data // 拿到新的 token pair

          // 更新 Pinia
          authStore.refreshSuccess(newData)

          // 執行隊列
          this.requestsQueue.forEach((cb) => cb(newData.access_token))
          this.requestsQueue = []

          // 重試原請求
          config.headers.Authorization = `Bearer ${newData.access_token}`
          return this.service(config)
        } catch (refreshErr) {
          // 換證失敗 -> 登出
          this.requestsQueue = []
          authStore.logout()
          window.location.href = '/login?expired=1'
          return Promise.reject(refreshErr)
        } finally {
          this.isRefreshing = false
        }
      }
    }

    // 其他錯誤交給 handlingErrors
    handleError(error)
    return Promise.reject(error)
  }

  private getBaseURL(): string {
    const url = import.meta.env.VITE_API_BASE_URL
    if (import.meta.env.DEV) {
      return `http://${window.location.hostname}:8000`
    }
    return url || 'http://localhost:8000'
  }

  // === 公開 API 方法 (泛型 T 代表回傳資料型別) ===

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

// 匯出單例
const initialBaseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:7700'
// const initialBaseURL = import.meta.env.DEV
//   ? `http://${window.location.hostname}:7700`
//   : (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000')

export default new RequestHttp({
  baseURL: initialBaseURL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})
