import type { AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import { handleError, SILENT_CODES } from './handlingErrors'

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  error: vi.fn(),
  isPwaStandaloneNow: vi.fn(() => false),
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    warning: mocks.warning,
  },
  ElMessageBox: {
    alert: mocks.alert,
  },
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  isPwaStandaloneNow: mocks.isPwaStandaloneNow,
}))

function createAxiosError(
  code?: string,
  message = 'Backend message',
  status = 400,
): AxiosError<ApiResponse> {
  const config = {
    headers: {} as AxiosHeaders,
  } as InternalAxiosRequestConfig
  return {
    config,
    isAxiosError: true,
    message,
    name: 'AxiosError',
    response: {
      config,
      data: {
        code,
        data: null,
        message,
        result: false,
      },
      headers: {},
      status,
      statusText: 'Error',
    },
    toJSON: () => ({}),
  } as unknown as AxiosError<ApiResponse>
}

function createOfflineError(): AxiosError<ApiResponse> {
  return {
    isAxiosError: true,
    message: 'Network Error',
    name: 'AxiosError',
    toJSON: () => ({}),
  } as AxiosError<ApiResponse>
}

describe('handleError', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.alert.mockResolvedValue(undefined)
    mocks.isPwaStandaloneNow.mockReturnValue(false)
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    warnSpy.mockRestore()
  })

  it('離線錯誤使用單一 alert 並回報已處理', () => {
    expect(handleError(createOfflineError())).toBe(true)

    expect(mocks.alert).toHaveBeenCalledWith(
      '無法連線到伺服器，請確認網路狀態或稍後再試。',
      '連線失敗',
      {
        type: 'error',
        confirmButtonText: '我知道了',
        center: true,
        roundButton: true,
      },
    )
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it('並行請求同時離線失敗時，連線失敗對話框開啟期間只彈一個，關閉後可再彈', async () => {
    let closeAlert: () => void = () => undefined
    mocks.alert.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        closeAlert = resolve
      }),
    )

    expect(handleError(createOfflineError())).toBe(true)
    expect(handleError(createOfflineError())).toBe(true)
    expect(mocks.alert).toHaveBeenCalledTimes(1)

    closeAlert()
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    handleError(createOfflineError())
    expect(mocks.alert).toHaveBeenCalledTimes(2)
  })

  it('PWA standalone 離線錯誤不跳封鎖式 alert，交回未處理讓呼叫端自行顯示降級提示', () => {
    mocks.isPwaStandaloneNow.mockReturnValue(true)

    expect(handleError(createOfflineError())).toBe(false)

    expect(mocks.alert).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it.each(SILENT_CODES)('%s 保持 silent 並回報尚未顯示 feedback', (code) => {
    expect(handleError(createAxiosError(code))).toBe(false)

    expect(mocks.alert).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalled()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('C2：FINANCE_ACCOUNT_ARCHIVED 不跳全域 toast（由 composable 以確認對話框引導重新啟用）', () => {
    expect(handleError(createAxiosError('FINANCE_ACCOUNT_ARCHIVED', '帳戶已封存', 409))).toBe(false)

    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it.each([
    ['AUTH_ACCESS_DENIED', 'warning', '權限不足，無法執行此操作'],
    ['RES_CONFLICT', 'warning', 'Backend message'],
    ['USER_CONFLICT', 'warning', 'Backend message'],
    ['BIZ_RULE_VIOLATION', 'error', 'Backend message'],
    ['VALIDATION_ERROR', 'warning', '資料格式錯誤，請檢查輸入'],
    ['RATE_LIMIT_EXCEEDED', 'warning', 'Backend message'],
    ['AUTH_LOGOUT_REVOCATION_FAILED', 'error', 'Backend message'],
    ['SYS_UNAVAILABLE', 'error', 'Backend message'],
    ['SYS_EMAIL_SEND_FAILED', 'error', 'Backend message'],
    ['DB_ERROR', 'error', '伺服器忙碌中，請稍後再試'],
    ['SYS_ROLE_MISSING', 'error', '伺服器忙碌中，請稍後再試'],
    ['SYS_EXTERNAL_SERVICE_ERROR', 'error', '伺服器忙碌中，請稍後再試'],
    ['UNKNOWN_CODE', 'error', 'Backend message'],
  ] as const)('$0 對應 $1 feedback', (code, variant, expectedMessage) => {
    expect(handleError(createAxiosError(code))).toBe(true)

    expect(mocks[variant]).toHaveBeenCalledWith(expectedMessage)
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  describe('MODULE_UNAVAILABLE（模組維護中）', () => {
    let caseIndex = 0

    beforeEach(() => {
      vi.useFakeTimers()
      // 節流狀態在模組層級：每個案例的起點都比上一個案例晚 10 分鐘，確保落在節流窗之外
      caseIndex += 1
      vi.setSystemTime(new Date('2030-01-01T00:00:00Z').getTime() + caseIndex * 10 * 60_000)
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('顯示 warning（非 error）並回報已處理', () => {
      expect(
        handleError(createAxiosError('MODULE_UNAVAILABLE', '此模組維護中，請稍後再試', 503)),
      ).toBe(true)

      expect(mocks.warning).toHaveBeenCalledWith('此模組維護中，請稍後再試')
      expect(mocks.error).not.toHaveBeenCalled()
      expect(mocks.alert).not.toHaveBeenCalled()
    })

    it('30 秒內連續多筆請求只跳一次提示（背景同步不刷屏），超過後再次提示', () => {
      const err = createAxiosError('MODULE_UNAVAILABLE', '此模組維護中，請稍後再試', 503)

      expect(handleError(err)).toBe(true)
      expect(handleError(err)).toBe(true)
      vi.advanceTimersByTime(29_000)
      expect(handleError(err)).toBe(true)
      expect(mocks.warning).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(2_000)
      expect(handleError(err)).toBe(true)
      expect(mocks.warning).toHaveBeenCalledTimes(2)
    })
  })
})
