// src/core/errors.ts

export type ApiErrorCode =
  | 'RES_NOT_FOUND'
  | 'AUTH_FAILED'
  | 'AUTH_ACCESS_DENIED'
  | 'AUTH_TOKEN_EXPIRED'
  | 'VALIDATION_ERROR'
  | string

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
