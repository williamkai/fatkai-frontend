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
  | 'SYS_UNAVAILABLE'
  // `string & {}` 保留上列字面值的自動補全，同時仍接受後端新增的其他錯誤碼
  | (string & {})

export class AppError extends Error {
  code: ApiErrorCode
  status: number
  /** 是否已被全域處理（不需要 composable 再跳訊息） */
  handled: boolean

  constructor(opts: { message: string; code: ApiErrorCode; status: number; handled: boolean }) {
    super(opts.message)
    this.code = opts.code
    this.status = opts.status
    this.handled = opts.handled
  }
}

/** 閘道回報後端不可用：後端行程掛掉但前面還有 reverse proxy／雲端平台閘道擋著時常見的回應碼，
 *  跟 status===0（完全沒收到回應）同樣代表「連不上真正的伺服器」，只是這種情況 axios 有收到回應。 */
const GATEWAY_DOWN_STATUSES = [502, 503, 504]

/** 判斷這個錯誤是不是「伺服器連不上」：完全沒收到回應（DNS 失敗／連線被拒絕／逾時，status 0），
 *  或收到閘道回報的服務不可用。供離線降級判斷（offline/mode/useModuleSyncMode.ts 的讀取分流、
 *  各 Cloud-Synced 模組寫入路徑的斷線 fallback）共用，避免同一個判斷條件在多處各自維護一份。 */
export function isServerUnreachable(error: unknown): boolean {
  return (
    error instanceof AppError &&
    (error.status === 0 || GATEWAY_DOWN_STATUSES.includes(error.status))
  )
}
