/**
 * 應用程式錯誤型別與 `AppError` 類別：供 request 攔截器與 composable 判斷是否已由全域處理。
 */
export type ApiErrorCode =
  | 'RES_NOT_FOUND'
  | 'AUTH_FAILED'
  | 'AUTH_ACCESS_DENIED'
  | 'AUTH_TOKEN_EXPIRED'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMIT_EXCEEDED'
  | 'AUTH_LOGOUT_REVOCATION_FAILED'
  | 'AUTH_EPOCH_SYNC_FAILED'
  | 'SYS_UNAVAILABLE'
  | 'MODULE_UNAVAILABLE'
  | 'AUTH_GOOGLE_UNAVAILABLE'
  | 'AUTH_TURNSTILE_UNAVAILABLE'
  | 'SYS_FILE_STORAGE_UNAVAILABLE'
  // `string & {}` 保留上列字面值的自動補全，同時仍接受後端新增的其他錯誤碼
  | (string & {})

export class AppError extends Error {
  code: ApiErrorCode
  status: number
  /** 是否已被全域處理（不需要 composable 再跳訊息） */
  handled: boolean
  /** 後端錯誤回應附帶的 `data`（例如匯入預檢失敗的逐筆報告）；沒有就是 undefined */
  data?: unknown

  constructor(opts: {
    message: string
    code: ApiErrorCode
    status: number
    handled: boolean
    data?: unknown
  }) {
    super(opts.message)
    this.code = opts.code
    this.status = opts.status
    this.handled = opts.handled
    this.data = opts.data
  }
}

/** 閘道回報後端不可用：後端行程掛掉但前面還有 reverse proxy／雲端平台閘道擋著時常見的回應碼，
 *  跟 status===0（完全沒收到回應）同樣代表「連不上真正的伺服器」，只是這種情況 axios 有收到回應。 */
const GATEWAY_DOWN_STATUSES = [502, 503, 504]

/** 後端單一功能不可用的 503 code（Google OAuth／Turnstile／檔案儲存／登出撤銷／權限快取同步）：伺服器本身是通的，
 *  只有該功能暫停，不可觸發整站離線降級（見 fatkai-api app/core/exceptions/types.py）。 */
const SINGLE_FEATURE_UNAVAILABLE_CODES: readonly string[] = [
  'AUTH_GOOGLE_UNAVAILABLE',
  'AUTH_TURNSTILE_UNAVAILABLE',
  'SYS_FILE_STORAGE_UNAVAILABLE',
  'AUTH_LOGOUT_REVOCATION_FAILED',
  'AUTH_EPOCH_SYNC_FAILED',
]

function isSingleFeatureUnavailable(error: AppError): boolean {
  return error.status === 503 && SINGLE_FEATURE_UNAVAILABLE_CODES.includes(error.code)
}

/** 判斷這個錯誤是不是「伺服器連不上」：完全沒收到回應（DNS 失敗／連線被拒絕／逾時，status 0），
 *  或收到閘道回報的服務不可用。供離線降級判斷（offline/mode/useModuleSyncMode.ts 的讀取分流、
 *  各 Cloud-Synced 模組寫入路徑的斷線 fallback）共用，避免同一個判斷條件在多處各自維護一份。 */
export function isServerUnreachable(error: unknown): boolean {
  return (
    error instanceof AppError &&
    !isModuleUnavailable(error) &&
    !isSingleFeatureUnavailable(error) &&
    (error.status === 0 || GATEWAY_DOWN_STATUSES.includes(error.status))
  )
}

/** 該模組被 Admin 全域停用（ADR-0010）：後端回 503 `MODULE_UNAVAILABLE`。伺服器本身是通的，
 *  只有這個模組暫停服務，所以不能當成「伺服器連不上」（否則整個 PWA 會誤入離線模式）；
 *  推送佇列遇到時維持草稿為 pending、中止該模組本輪推送，模組恢復後下一輪自動重送。 */
export function isModuleUnavailable(error: unknown): boolean {
  return error instanceof AppError && error.status === 503 && error.code === 'MODULE_UNAVAILABLE'
}
