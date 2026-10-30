/**
 * HTTP 客戶端單例：基底 URL、攔截器、Cookie 憑證（withCredentials）與換證佇列。
 * 認證僅依 HttpOnly Cookie，不重複寫 Authorization；錯誤委派至 `handleError`。
 * 僅傳輸與認證層；業務邏輯請放在 composable 或 feature 內。
 */
import type { ApiResponse } from '@/core/types'
import type { RefreshPayload } from '@/features/auth/types'
import type {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'
import axios from 'axios'

import { API_BASE_URL } from '@/core/utils/url'

import {
  markTokenRefreshed,
  runWithCrossTabRefreshLock,
  wasTokenRefreshedRecently,
} from './crossTabRefreshLock'
import { AppError } from './errors'
import { handleError } from './handlingErrors'

/**
 * 換證失敗是否只是暫時性問題（5xx 或完全沒收到回應）。後端 refresh 會先查 DB 再佔用舊 JTI，
 * DB 出錯回 500／503 時舊 refresh token 仍然有效，此時不該清 Cookie 強制登出，讓下一次請求再觸發換證。
 * 4xx／業務失敗（憑證確實失效）與非 axios 錯誤仍視為換證失敗。
 */
function isTransientRefreshFailure(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const candidate = error as { isAxiosError?: boolean; response?: { status?: number } }
  if (candidate.isAxiosError !== true) return false
  const status = candidate.response?.status
  // 429：換證被限流（每 IP 每分鐘），session 本身未失效，不可當成登出
  return status === undefined || status === 429 || status >= 500
}

/** 與後端 Token／auth RefreshPayload 同形（含完整 UserInfo） */
type RefreshResponse = RefreshPayload

export interface AuthHandlers {
  onRefreshSuccess: (data: RefreshResponse) => void
  onAuthFail: () => void | Promise<void>
}

/** 避免舊 Bearer 蓋過 Cookie（防禦性） */
function clearAuthorizationHeader(config: InternalAxiosRequestConfig): void {
  const headers = config.headers
  if (!headers) return
  if (typeof headers.delete === 'function') {
    headers.delete('Authorization')
    return
  }
  delete (headers as Record<string, unknown>).Authorization
}

type QueuedRetry = {
  resolve: (value: AxiosResponse) => void
  reject: (reason?: unknown) => void
  config: InternalAxiosRequestConfig & { _retry?: boolean }
}

/** 帳密登入／註冊、訪客端點（Host 帳號停用回 401）等 AUTH_FAILED 為預期業務錯誤，不應清 session */
const AUTH_FAILED_SKIP_SESSION_RESET_SUFFIXES = [
  '/v1/auth/login',
  '/v1/users/register',
  '/v1/auth/complete-registration',
  '/v1/auth/resend-verification',
  '/v1/auth/google/callback',
  '/v1/date-invites/guest/view',
  '/v1/date-invites/guest/response',
  '/v1/date-invites/guest/rsvp',
] as const

function requestPath(config: InternalAxiosRequestConfig): string {
  const raw = config.url ?? ''
  if (raw.startsWith('http')) {
    try {
      return new URL(raw).pathname
    } catch {
      return raw
    }
  }
  return raw
}

function shouldResetSessionOnAuthFailed(config: InternalAxiosRequestConfig): boolean {
  const path = requestPath(config)
  return !AUTH_FAILED_SKIP_SESSION_RESET_SUFFIXES.some(
    (suffix) => path === suffix || path.endsWith(suffix),
  )
}

/**
 * 封裝 HTTP 請求類別
 */
class RequestHttp {
  private service: AxiosInstance
  /** 攔截器側通道：無 response interceptor，避免 refresh 遞迴；沿用單例 timeout */
  private readonly authTransport: AxiosInstance
  private readonly baseURL: string
  private isRefreshing = false
  private manualRefreshPromise: Promise<RefreshResponse | null> | null = null
  private forcingReLoginPromise: Promise<void> | null = null
  private requestsQueue: QueuedRetry[] = []
  private authHandlers: AuthHandlers | null = null

  constructor(config: AxiosRequestConfig) {
    this.baseURL = (config.baseURL as string) || ''
    this.service = axios.create({ ...config, withCredentials: true })
    this.authTransport = axios.create({
      baseURL: this.baseURL,
      timeout: (config.timeout as number) ?? 10000,
      withCredentials: true,
      headers: config.headers,
    })

    this.setupInterceptors()
  }

  public setAuthHandlers(handlers: AuthHandlers): void {
    this.authHandlers = handlers
  }

  private setupInterceptors(): void {
    this.service.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: AxiosError<ApiResponse>) => this.handleResponseError(error),
    )
  }

  /** 清除 HttpOnly Cookie 並導向登入；同一波並行 401 共用一次操作，完成後允許新 session 再觸發 */
  private clearServerSessionAndReLogin(): Promise<void> {
    if (this.forcingReLoginPromise) return this.forcingReLoginPromise

    const operation = (async (): Promise<void> => {
      try {
        await this.authTransport.post('/v1/auth/logout', {})
      } catch (error: unknown) {
        // 與使用者主動 logout（fail-closed）刻意不同：401/過期路徑優先離開受保護頁面，Redis 短暫故障時仍清前端。
        console.warn('[request] 清除失效的伺服器 session 失敗，仍繼續清除前端 session', error)
      }
      if (this.authHandlers) {
        await this.authHandlers.onAuthFail()
      } else {
        window.location.href = '/login?expired=1'
      }
    })()

    this.forcingReLoginPromise = operation.finally(() => {
      this.forcingReLoginPromise = null
    })
    return this.forcingReLoginPromise
  }

  /**
   * 在跨分頁鎖內呼叫：若別的分頁在極短時間內已換證成功就不再換證（後端每個 refresh token 只能用一次，
   * 重送只會被當成失效而登出）；否則換證並記錄時間讓排在後面的分頁看得到。
   */
  private async refreshUnlessAnotherTabJustDid(
    status: number | undefined,
  ): Promise<RefreshResponse | null> {
    if (wasTokenRefreshedRecently()) return null

    const { data: res } = await this.authTransport.post<ApiResponse<RefreshResponse>>(
      '/v1/auth/refresh',
      {},
    )
    const newData = res.data
    if (!res.result || !newData) {
      throw new AppError({
        message: res.message || '換證失敗，請重新登入',
        code: res.code || 'AUTH_REFRESH_FAILED',
        status: status || 401,
        handled: true,
      })
    }
    markTokenRefreshed()
    return newData
  }

  /**
   * 供攔截器以外的呼叫端（例如權限變更後主動換證）使用的協調入口：同樣走跨分頁鎖與「剛換過就跳過」，
   * 並共用同一個進行中的 Promise。回傳 null 代表別的分頁／攔截器剛換證成功，Cookie 已是新的。
   * 失敗時直接拋出，不觸發登出，由呼叫端決定如何提示。
   */
  public refreshSession(): Promise<RefreshResponse | null> {
    if (!this.manualRefreshPromise) {
      this.manualRefreshPromise = runWithCrossTabRefreshLock(() =>
        this.refreshUnlessAnotherTabJustDid(undefined),
      ).finally(() => {
        this.manualRefreshPromise = null
      })
    }
    return this.manualRefreshPromise
  }

  private async handleResponseError(error: AxiosError<ApiResponse>): Promise<AxiosResponse> {
    const config = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (!config) return Promise.reject(error)

    if (error.response) {
      const { code } = error.response.data || {}

      if (code === 'AUTH_TOKEN_EXPIRED' && !config._retry) {
        config._retry = true

        if (this.isRefreshing) {
          return new Promise<AxiosResponse>((resolve, reject) => {
            this.requestsQueue.push({ resolve, reject, config })
          })
        }

        this.isRefreshing = true

        try {
          // 跨分頁互斥：其他分頁剛換證成功時回傳 null，Cookie 已是新的，直接重送原請求即可
          const newData = await runWithCrossTabRefreshLock(() =>
            this.refreshUnlessAnotherTabJustDid(error.response?.status),
          )
          if (newData && this.authHandlers) {
            this.authHandlers.onRefreshSuccess(newData)
          }

          const pending = [...this.requestsQueue]
          this.requestsQueue = []
          pending.forEach(({ resolve, reject, config: queued }) => {
            clearAuthorizationHeader(queued)
            void this.service(queued).then(resolve).catch(reject)
          })

          clearAuthorizationHeader(config)
          return this.service(config)
        } catch (refreshErr) {
          const pending = [...this.requestsQueue]
          this.requestsQueue = []
          if (isTransientRefreshFailure(refreshErr)) {
            // 保留 session：只讓這批請求失敗，舊 refresh token 仍有效，下一次請求會再觸發換證
            const transientErr = this.toAppError(refreshErr as AxiosError<ApiResponse>)
            pending.forEach(({ reject }) => {
              reject(transientErr)
            })
            return Promise.reject(transientErr)
          }
          // 換證 4xx 代表 session 已失效：統一包成 AppError（已由導向登入頁處理），避免呼叫端誤判為本機錯誤
          const sessionEndedErr = this.toSessionEndedError(refreshErr)
          pending.forEach(({ reject }) => {
            reject(sessionEndedErr)
          })
          try {
            await this.clearServerSessionAndReLogin()
          } finally {
            // 等待登出期間 isRefreshing 仍為 true，新進來的過期請求會被推入佇列；
            // 這裡一併拒絕，避免它們永遠不 settle
            const late = [...this.requestsQueue]
            this.requestsQueue = []
            late.forEach(({ reject }) => {
              reject(sessionEndedErr)
            })
          }

          return Promise.reject(sessionEndedErr)
        } finally {
          this.isRefreshing = false
        }
      }

      // 重試過一次仍收到 AUTH_TOKEN_EXPIRED：極窄的邊界情境（例如 refresh 讀取 DB 到重試請求
      // 驗證的極短時間窗內，剛好被管理員異動同一使用者的權限），代表這次 refresh 換到的憑證
      // 立刻又失效了。比照 AUTH_FAILED 明確強制重新登入，不落到下面
      // SILENT_CODES 的通用靜默處理，避免使用者卡在模糊的失敗畫面卻沒有導回登入頁的路徑。
      if (code === 'AUTH_TOKEN_EXPIRED' && config._retry) {
        await this.clearServerSessionAndReLogin()
        return Promise.reject(
          new AppError({
            message: error.response?.data?.message || '登入已過期，請重新登入',
            code: 'AUTH_TOKEN_EXPIRED',
            status: error.response?.status || 401,
            handled: true,
          }),
        )
      }

      // Cookie 皆失效（無 refresh）時後端回 AUTH_FAILED；清 persist 的 user 避免幽靈 session 擋住登入頁
      if (
        code === 'AUTH_FAILED' &&
        error.response.status === 401 &&
        shouldResetSessionOnAuthFailed(config)
      ) {
        await this.clearServerSessionAndReLogin()
        return Promise.reject(
          new AppError({
            message: error.response?.data?.message || '登入已過期，請重新登入',
            code: 'AUTH_FAILED',
            status: 401,
            handled: true,
          }),
        )
      }
    }

    return Promise.reject(this.toAppError(error))
  }

  /** 經 `handleError` 顯示全域提示後轉成 AppError；`handled` 告訴 composable 是否已有全域提示 */
  private toSessionEndedError(error: unknown): AppError {
    if (error instanceof AppError) return error
    const axiosErr = error as AxiosError<ApiResponse>
    return new AppError({
      message: axiosErr.response?.data?.message || '登入已過期，請重新登入',
      code: axiosErr.response?.data?.code || 'AUTH_REFRESH_FAILED',
      status: axiosErr.response?.status || 401,
      handled: true,
    })
  }

  private toAppError(error: AxiosError<ApiResponse>): AppError {
    const handled = handleError(error)
    return new AppError({
      message: error.response?.data?.message || error.message,
      code: error.response?.data?.code || 'UNKNOWN',
      status: error.response?.status || 0,
      handled,
      // 後端錯誤回應可能附帶 data（例如匯入預檢失敗的逐筆報告），保留給呼叫端顯示
      data: error.response?.data?.data,
    })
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

export default new RequestHttp({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})
