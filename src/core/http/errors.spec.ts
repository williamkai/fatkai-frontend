import { describe, expect, it } from 'vitest'
import { AppError, isModuleUnavailable, isServerUnreachable } from './errors'

function makeError(status: number, code: string): AppError {
  return new AppError({ message: 'msg', code, status, handled: true })
}

describe('isServerUnreachable', () => {
  it.each([0, 502, 503, 504])('status %i 且非模組維護碼：視為連不上伺服器', (status) => {
    expect(isServerUnreachable(makeError(status, 'UNKNOWN'))).toBe(true)
  })

  it.each(['SYS_UNAVAILABLE', 'SYS_REDIS_UNAVAILABLE'])(
    '503 %s（整體服務不可用）仍視為連不上伺服器',
    (code) => {
      expect(isServerUnreachable(makeError(503, code))).toBe(true)
    },
  )

  it.each([
    'AUTH_GOOGLE_UNAVAILABLE',
    'AUTH_TURNSTILE_UNAVAILABLE',
    'SYS_FILE_STORAGE_UNAVAILABLE',
    'AUTH_LOGOUT_REVOCATION_FAILED',
    'AUTH_EPOCH_SYNC_FAILED',
  ])('503 %s（單一功能不可用）不是連不上伺服器，避免整站誤降級離線', (code) => {
    expect(isServerUnreachable(makeError(503, code))).toBe(false)
  })

  it('502／504 即使帶單一功能 code 仍視為閘道故障', () => {
    expect(isServerUnreachable(makeError(502, 'AUTH_GOOGLE_UNAVAILABLE'))).toBe(true)
    expect(isServerUnreachable(makeError(504, 'SYS_FILE_STORAGE_UNAVAILABLE'))).toBe(true)
    expect(isServerUnreachable(makeError(502, 'AUTH_LOGOUT_REVOCATION_FAILED'))).toBe(true)
    expect(isServerUnreachable(makeError(504, 'AUTH_EPOCH_SYNC_FAILED'))).toBe(true)
  })

  it('503 MODULE_UNAVAILABLE（單一模組被停用）不是連不上伺服器，避免整個 PWA 誤入離線模式', () => {
    expect(isServerUnreachable(makeError(503, 'MODULE_UNAVAILABLE'))).toBe(false)
  })

  it('非 AppError 與一般業務錯誤不算連不上伺服器', () => {
    expect(isServerUnreachable(new Error('x'))).toBe(false)
    expect(isServerUnreachable(makeError(422, 'VALIDATION_ERROR'))).toBe(false)
  })
})

describe('isModuleUnavailable', () => {
  it('只在 503 且 code 為 MODULE_UNAVAILABLE 時為 true', () => {
    expect(isModuleUnavailable(makeError(503, 'MODULE_UNAVAILABLE'))).toBe(true)
    expect(isModuleUnavailable(makeError(503, 'SYS_UNAVAILABLE'))).toBe(false)
    expect(isModuleUnavailable(makeError(403, 'MODULE_UNAVAILABLE'))).toBe(false)
    expect(isModuleUnavailable(new Error('x'))).toBe(false)
  })
})
