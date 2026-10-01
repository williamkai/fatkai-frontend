import type { FormInstance } from 'element-plus'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RegisterData } from '../types'
import { useRegistrationFlow, type UseRegistrationFlowReturn } from './useRegistrationFlow'

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  push: vi.fn(),
  register: vi.fn(),
  useAuth: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('./useAuth', () => ({
  useAuth: mocks.useAuth,
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
  ElMessageBox: {
    alert: mocks.alert,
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

function fillValidForm(state: UseRegistrationFlowReturn): void {
  state.registerForm.username = 'william'
  state.registerForm.email = 'william@example.com'
  state.registerForm.password = 'SafePassword1'
  state.registerForm.confirmPassword = 'SafePassword1'
  state.turnstileToken.value = 'turnstile-token'
}

describe('useRegistrationFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.alert.mockResolvedValue('confirm')
    mocks.push.mockResolvedValue(undefined)
    mocks.register.mockResolvedValue(true)
    mocks.useAuth.mockReturnValue({
      isLoading: ref(false),
      register: mocks.register,
    })
  })

  it('缺少 formRef 或已有請求時不驗證也不送出', async () => {
    const loading = ref(true)
    mocks.useAuth.mockReturnValue({
      isLoading: loading,
      register: mocks.register,
    })
    const state = useRegistrationFlow()
    const form = createForm()

    await state.submitRegister(undefined, vi.fn())
    await state.submitRegister(form, vi.fn())

    expect(form.validate).not.toHaveBeenCalled()
    expect(mocks.register).not.toHaveBeenCalled()
  })

  it('表單驗證失敗或缺少 Turnstile token 時不呼叫 register', async () => {
    const state = useRegistrationFlow()

    await state.submitRegister(createForm(false), vi.fn())
    await state.submitRegister(createForm(), vi.fn())

    expect(mocks.register).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('請先完成人機驗證')
  })

  it('註冊成功後顯示單一說明 Dialog 並前往登入頁', async () => {
    const state = useRegistrationFlow()
    fillValidForm(state)
    const resetTurnstile = vi.fn()

    await state.submitRegister(createForm(), resetTurnstile)

    const payload: RegisterData = {
      username: 'william',
      email: 'william@example.com',
      password: 'SafePassword1',
      turnstile_token: 'turnstile-token',
    }
    expect(mocks.register).toHaveBeenCalledWith(payload)
    expect(mocks.alert).toHaveBeenCalledWith(
      expect.stringContaining('驗證信'),
      '🎉 註冊成功',
      expect.objectContaining({
        confirmButtonText: '我知道了，前往登入頁',
        type: 'success',
      }),
    )
    expect(mocks.push).toHaveBeenCalledWith('/login')
    expect(resetTurnstile).not.toHaveBeenCalled()
  })

  it.each(['close', 'cancel'] as const)(
    'L-054：說明 Dialog 以 %s（X／Esc／點遮罩）關閉時仍前往登入頁，不停在已送出的註冊表單',
    async (reason) => {
      mocks.alert.mockRejectedValueOnce(reason)
      const state = useRegistrationFlow()
      fillValidForm(state)

      await expect(state.submitRegister(createForm(), vi.fn())).resolves.toBeUndefined()

      expect(mocks.push).toHaveBeenCalledWith('/login')
    },
  )

  it('註冊失敗時保留帳號與 Email，清除密碼並重設 Turnstile', async () => {
    mocks.register.mockResolvedValueOnce(false)
    const state = useRegistrationFlow()
    fillValidForm(state)
    const resetTurnstile = vi.fn()

    await state.submitRegister(createForm(), resetTurnstile)

    expect(state.registerForm.username).toBe('william')
    expect(state.registerForm.email).toBe('william@example.com')
    expect(state.registerForm.password).toBe('')
    expect(state.registerForm.confirmPassword).toBe('')
    expect(resetTurnstile).toHaveBeenCalledTimes(1)
    expect(mocks.alert).not.toHaveBeenCalled()
  })

  it('第一個註冊請求未完成時忽略第二次送出', async () => {
    const isLoading = ref(false)
    const deferred = createDeferred<boolean>()
    mocks.register.mockImplementationOnce((): Promise<boolean> => {
      isLoading.value = true
      return deferred.promise.finally(() => {
        isLoading.value = false
      })
    })
    mocks.useAuth.mockReturnValue({
      isLoading,
      register: mocks.register,
    })
    const state = useRegistrationFlow()
    fillValidForm(state)
    const form = createForm()

    const first = state.submitRegister(form, vi.fn())
    const second = state.submitRegister(form, vi.fn())

    expect(mocks.register).toHaveBeenCalledTimes(1)
    deferred.resolve(false)
    await Promise.all([first, second])
    expect(mocks.register).toHaveBeenCalledTimes(1)
  })
})
