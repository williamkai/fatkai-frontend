import { flushPromises, mount } from '@vue/test-utils'
import type { FormInstance } from 'element-plus'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CompleteRegistrationResult } from './useAuth'
import {
  useCompleteRegistration,
  type UseCompleteRegistrationReturn,
} from './useCompleteRegistration'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  route: {
    query: {} as Record<string, string | undefined>,
  },
  useAuth: vi.fn(),
  completeRegistration: vi.fn(),
}))

vi.mock('./useAuth', () => ({
  useAuth: mocks.useAuth,
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({
    push: mocks.push,
  }),
}))

interface Mounted {
  state: UseCompleteRegistrationReturn
  unmount: () => void
}

function mountComposable(): Mounted {
  let captured: UseCompleteRegistrationReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useCompleteRegistration()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Complete registration composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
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

function outcome(result: CompleteRegistrationResult): void {
  mocks.completeRegistration.mockResolvedValueOnce(result)
}

describe('useCompleteRegistration（S3：驗證信連結頁設定密碼）', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    mocks.route.query = { token: 'verify-token' }
    mocks.useAuth.mockReturnValue({ completeRegistration: mocks.completeRegistration })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('缺少 token：直接顯示無效連結且不呼叫 API，送出也不會打 API', async () => {
    mocks.route.query = {}
    const { state, unmount } = mountComposable()

    expect(state.status.value).toBe('invalid-link')
    expect(state.message.value).toContain('缺少驗證碼')
    await state.submit(createForm())

    expect(mocks.completeRegistration).not.toHaveBeenCalled()
    unmount()
  })

  it('有 token：等待使用者設定密碼，進頁面不會自動呼叫 API（不再自動驗證）', async () => {
    const { state, unmount } = mountComposable()
    await flushPromises()

    expect(state.status.value).toBe('form')
    expect(mocks.completeRegistration).not.toHaveBeenCalled()
    unmount()
  })

  it('表單驗證未通過時不送出', async () => {
    const { state, unmount } = mountComposable()

    await state.submit(createForm(false))

    expect(mocks.completeRegistration).not.toHaveBeenCalled()
    expect(state.status.value).toBe('form')
    unmount()
  })

  it('送出 token 與使用者設定的密碼；成功後清空密碼欄位並倒數五秒導向登入頁', async () => {
    outcome({ status: 'success' })
    const { state, unmount } = mountComposable()
    state.form.password = 'SafePassword1'
    state.form.confirmPassword = 'SafePassword1'

    await state.submit(createForm())
    await flushPromises()

    expect(mocks.completeRegistration).toHaveBeenCalledWith({
      token: 'verify-token',
      password: 'SafePassword1',
    })
    expect(state.status.value).toBe('success')
    expect(state.form.password).toBe('')
    expect(state.form.confirmPassword).toBe('')

    await vi.advanceTimersByTimeAsync(4000)
    expect(state.countdown.value).toBe(1)
    expect(mocks.push).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    expect(mocks.push).toHaveBeenCalledWith('/login')
    unmount()
  })

  it('連結無效或已過期（401）：顯示無效連結並引導重新發送，不啟動倒數', async () => {
    outcome({ status: 'invalid-link', message: '驗證連結無效或已過期' })
    const { state, unmount } = mountComposable()
    state.form.password = 'SafePassword1'

    await state.submit(createForm())

    expect(state.status.value).toBe('invalid-link')
    expect(state.message.value).toContain('重新發送驗證信')
    await vi.advanceTimersByTimeAsync(5000)
    expect(mocks.push).not.toHaveBeenCalled()
    unmount()
  })

  it('帳號或信箱已被使用（409）：顯示後端說明，無法重試', async () => {
    outcome({ status: 'rejected', message: '此 Email 已完成註冊，請直接登入' })
    const { state, unmount } = mountComposable()

    await state.submit(createForm())

    expect(state.status.value).toBe('rejected')
    expect(state.message.value).toBe('此 Email 已完成註冊，請直接登入')
    unmount()
  })

  it('可重試的失敗（密碼不符規則、連線失敗）：留在表單、保留已輸入的密碼並顯示原因', async () => {
    outcome({ status: 'retryable', message: '密碼必須包含至少一個大寫字母' })
    const { state, unmount } = mountComposable()
    state.form.password = 'safepassword1'
    state.form.confirmPassword = 'safepassword1'

    await state.submit(createForm())

    expect(state.status.value).toBe('form')
    expect(state.message.value).toBe('密碼必須包含至少一個大寫字母')
    expect(state.form.password).toBe('safepassword1')
    expect(state.isSubmitting.value).toBe(false)
    unmount()
  })

  it('送出中忽略重複送出，只打一次 API', async () => {
    let resolveRequest: (value: CompleteRegistrationResult) => void = () => undefined
    mocks.completeRegistration.mockReturnValueOnce(
      new Promise<CompleteRegistrationResult>((resolve) => {
        resolveRequest = resolve
      }),
    )
    const { state, unmount } = mountComposable()

    const first = state.submit(createForm())
    await flushPromises()
    await state.submit(createForm())
    expect(mocks.completeRegistration).toHaveBeenCalledTimes(1)
    expect(state.isSubmitting.value).toBe(true)

    resolveRequest({ status: 'success' })
    await first
    unmount()
  })

  it('成功後離開頁面會清除倒數 timer，不再背景導向', async () => {
    outcome({ status: 'success' })
    const { state, unmount } = mountComposable()
    await state.submit(createForm())
    await flushPromises()
    unmount()

    await vi.advanceTimersByTimeAsync(5000)

    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('API 回應前就離開頁面：回應成功也不會啟動倒數或背景導向', async () => {
    let resolveRequest: (value: CompleteRegistrationResult) => void = () => undefined
    mocks.completeRegistration.mockReturnValueOnce(
      new Promise<CompleteRegistrationResult>((resolve) => {
        resolveRequest = resolve
      }),
    )
    const { state, unmount } = mountComposable()
    const pending = state.submit(createForm())
    await flushPromises()
    unmount()

    resolveRequest({ status: 'success' })
    await pending
    await vi.advanceTimersByTimeAsync(5000)

    expect(state.status.value).toBe('form')
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
