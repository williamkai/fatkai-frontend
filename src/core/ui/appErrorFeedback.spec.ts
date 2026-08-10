import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from './appErrorFeedback'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    warning: mocks.warning,
  },
}))

function createAppError(
  overrides: Partial<{
    code: string
    handled: boolean
    message: string
    status: number
  }> = {},
): AppError {
  return new AppError({
    code: 'SYS_UNAVAILABLE',
    handled: false,
    message: 'Backend message',
    status: 503,
    ...overrides,
  })
}

describe('showComposableApiErrorToast', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([new Error('Unexpected'), createAppError({ handled: true })])(
    '非未處理 AppError 不重複顯示 toast',
    (error) => {
      expect(showComposableApiErrorToast(error, 'Fallback')).toBe(false)
      expect(mocks.error).not.toHaveBeenCalled()
      expect(mocks.warning).not.toHaveBeenCalled()
    },
  )

  it('呼叫端指定的 silent code 不顯示 toast', () => {
    const error = createAppError({ code: 'RES_NOT_FOUND' })

    expect(
      showComposableApiErrorToast(error, 'Fallback', {
        silentCodes: ['RES_NOT_FOUND'],
      }),
    ).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('未處理 AppError 優先顯示 backend message', () => {
    expect(showComposableApiErrorToast(createAppError(), 'Fallback')).toBe(true)

    expect(mocks.error).toHaveBeenCalledWith('Backend message')
  })

  it('空白 backend message 改用 fallback', () => {
    const error = createAppError({ message: '   ' })

    expect(showComposableApiErrorToast(error, 'Fallback')).toBe(true)

    expect(mocks.error).toHaveBeenCalledWith('Fallback')
  })

  it.each([
    { status: 0, message: 'Network Error' },
    { status: 503, message: 'Request failed with status code 503' },
  ])(
    '連不上伺服器且無結構化錯誤碼（axios 原始訊息）改用 fallback，不顯示未翻譯英文',
    ({ status, message }) => {
      const error = createAppError({ status, code: 'UNKNOWN', message })

      expect(showComposableApiErrorToast(error, 'Fallback')).toBe(true)

      expect(mocks.error).toHaveBeenCalledWith('Fallback')
    },
  )

  it('warning variant 只呼叫 warning channel', () => {
    expect(
      showComposableApiErrorToast(createAppError(), 'Fallback', {
        variant: 'warning',
      }),
    ).toBe(true)

    expect(mocks.warning).toHaveBeenCalledWith('Backend message')
    expect(mocks.error).not.toHaveBeenCalled()
  })
})
