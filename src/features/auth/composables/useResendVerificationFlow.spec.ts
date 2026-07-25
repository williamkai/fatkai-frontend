import type { FormInstance } from 'element-plus'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResendVerificationData } from '../types'
import {
  useResendVerificationFlow,
  type UseResendVerificationFlowReturn,
} from './useResendVerificationFlow'

const mocks = vi.hoisted(() => ({
  resendVerification: vi.fn(),
  useAuth: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('./useAuth', () => ({
  useAuth: mocks.useAuth,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createForm(valid = true): FormInstance {
  return {
    validate: vi.fn(
      async (callback?: (isValid: boolean) => void | Promise<void>): Promise<boolean> => {
        await callback?.(valid)
        return valid
      },
    ),
  } as unknown as FormInstance
}

function fillValidForm(state: UseResendVerificationFlowReturn): void {
  state.form.email = 'william@example.com'
  state.turnstileToken.value = 'turnstile-token'
}

describe('useResendVerificationFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.resendVerification.mockResolvedValue(true)
    mocks.useAuth.mockReturnValue({
      isLoading: ref(false),
      resendVerification: mocks.resendVerification,
    })
  })

  it('缺少 formRef、已有請求或表單無效時不送出', async () => {
    const isLoading = ref(true)
    mocks.useAuth.mockReturnValue({
      isLoading,
      resendVerification: mocks.resendVerification,
    })
    const state = useResendVerificationFlow()
    const form = createForm()

    await state.submitResend(undefined, vi.fn())
    await state.submitResend(form, vi.fn())
    isLoading.value = false
    await state.submitResend(createForm(false), vi.fn())

    expect(form.validate).not.toHaveBeenCalled()
    expect(mocks.resendVerification).not.toHaveBeenCalled()
  })

  it('缺少 Turnstile token 時提示且不送 API', async () => {
    const state = useResendVerificationFlow()

    await state.submitResend(createForm(), vi.fn())

    expect(mocks.warning).toHaveBeenCalledWith('請先完成人機驗證')
    expect(mocks.resendVerification).not.toHaveBeenCalled()
  })

  it('成功時帶 email 與 Turnstile token 並切換為已寄送畫面', async () => {
    const state = useResendVerificationFlow()
    fillValidForm(state)
    const resetTurnstile = vi.fn()

    await state.submitResend(createForm(), resetTurnstile)

    const payload: ResendVerificationData = {
      email: 'william@example.com',
      turnstile_token: 'turnstile-token',
    }
    expect(mocks.resendVerification).toHaveBeenCalledWith(payload)
    expect(state.isSent.value).toBe(true)
    expect(resetTurnstile).not.toHaveBeenCalled()
  })

  it('失敗時保留 Email 並重設 Turnstile 供重試', async () => {
    mocks.resendVerification.mockResolvedValueOnce(false)
    const state = useResendVerificationFlow()
    fillValidForm(state)
    const resetTurnstile = vi.fn()

    await state.submitResend(createForm(), resetTurnstile)

    expect(state.isSent.value).toBe(false)
    expect(state.form.email).toBe('william@example.com')
    expect(resetTurnstile).toHaveBeenCalledTimes(1)
  })

  it('第一個重送請求未完成時忽略第二次送出', async () => {
    const isLoading = ref(false)
    const deferred = createDeferred<boolean>()
    mocks.resendVerification.mockImplementationOnce((): Promise<boolean> => {
      isLoading.value = true
      return deferred.promise.finally(() => {
        isLoading.value = false
      })
    })
    mocks.useAuth.mockReturnValue({
      isLoading,
      resendVerification: mocks.resendVerification,
    })
    const state = useResendVerificationFlow()
    fillValidForm(state)
    const form = createForm()

    const first = state.submitResend(form, vi.fn())
    const second = state.submitResend(form, vi.fn())

    expect(mocks.resendVerification).toHaveBeenCalledTimes(1)
    deferred.resolve(false)
    await Promise.all([first, second])
    expect(mocks.resendVerification).toHaveBeenCalledTimes(1)
  })
})
