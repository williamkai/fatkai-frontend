import { mount } from '@vue/test-utils'
import type { FormInstance } from 'element-plus'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TokenPayload, UserInfo } from '../types'
import { useLoginFlow, type UseLoginFlowReturn } from './useLoginFlow'

const mocks = vi.hoisted(() => ({
  abortLoginAfterCancelledAccountSwitch: vi.fn(),
  confirmLocalDataWipe: vi.fn(),
  ensureLocalMirrorOwnership: vi.fn(),
  googleLogin: vi.fn(),
  login: vi.fn(),
  loginSuccess: vi.fn(),
  redirectAfterAuthLogin: vi.fn(),
  replace: vi.fn(),
  route: {
    query: {} as Record<string, string | undefined>,
  },
  useAuth: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  errorToast: vi.fn(),
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.errorToast }))

vi.mock('./useAuth', () => ({
  useAuth: mocks.useAuth,
}))

vi.mock('./redirectAfterAuthLogin', () => ({
  redirectAfterAuthLogin: mocks.redirectAfterAuthLogin,
}))

vi.mock('@/offline/storage/localMirrorOwnership', () => ({
  ensureLocalMirrorOwnership: mocks.ensureLocalMirrorOwnership,
}))

vi.mock('./accountSwitchGuard', () => ({
  abortLoginAfterCancelledAccountSwitch: mocks.abortLoginAfterCancelledAccountSwitch,
  confirmLocalDataWipe: mocks.confirmLocalDataWipe,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    loginSuccess: mocks.loginSuccess,
  }),
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({
    replace: mocks.replace,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
    warning: mocks.warning,
  },
}))

function createUser(): UserInfo {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    nickname: '威廉',
    role_name: 'user',
    gender: 'male',
    active_modules: ['NOTE'],
  }
}

function createTokenPayload(): TokenPayload {
  return {
    user: createUser(),
  }
}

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

interface MountedLoginFlow {
  state: UseLoginFlowReturn
  unmount: () => void
}

function mountLoginFlow(): MountedLoginFlow {
  let captured: UseLoginFlowReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useLoginFlow()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Login flow was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useLoginFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.ensureLocalMirrorOwnership.mockResolvedValue('ready')
    mocks.abortLoginAfterCancelledAccountSwitch.mockResolvedValue(true)
    mocks.route.query = {}
    mocks.useAuth.mockReturnValue({
      googleLogin: mocks.googleLogin,
      isLoading: ref(false),
      login: mocks.login,
    })
  })

  it('表單、人機驗證與登入皆成功後更新 auth store 並安全導向', async () => {
    const payload = createTokenPayload()
    mocks.login.mockResolvedValue(payload)
    const { state, unmount } = mountLoginFlow()
    state.loginForm.username = 'william'
    state.loginForm.password = 'secret'
    state.turnstileToken.value = 'turnstile-token'
    const resetTurnstile = vi.fn()

    await state.submitLogin(createForm(), resetTurnstile)

    expect(mocks.login).toHaveBeenCalledWith({
      username: 'william',
      password: 'secret',
      turnstile_token: 'turnstile-token',
    })
    expect(mocks.loginSuccess).toHaveBeenCalledWith(payload)
    expect(mocks.ensureLocalMirrorOwnership).toHaveBeenCalledWith(
      payload.user.user_uuid,
      mocks.confirmLocalDataWipe,
    )
    expect(mocks.redirectAfterAuthLogin).toHaveBeenCalledWith(payload.user)
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('登入成功')
    expect(resetTurnstile).not.toHaveBeenCalled()
    unmount()
  })

  it('登入失敗時清除密碼並重設 Turnstile，保留帳號供重試', async () => {
    mocks.login.mockResolvedValue(null)
    const { state, unmount } = mountLoginFlow()
    state.loginForm.username = 'william'
    state.loginForm.password = 'wrong-password'
    state.turnstileToken.value = 'turnstile-token'
    const resetTurnstile = vi.fn()

    await state.submitLogin(createForm(), resetTurnstile)

    expect(state.loginForm.username).toBe('william')
    expect(state.loginForm.password).toBe('')
    expect(resetTurnstile).toHaveBeenCalledTimes(1)
    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(mocks.ensureLocalMirrorOwnership).not.toHaveBeenCalled()
    expect(mocks.redirectAfterAuthLogin).not.toHaveBeenCalled()
    unmount()
  })

  it('缺少 Turnstile token 時不呼叫登入 API 並提示使用者', async () => {
    const { state, unmount } = mountLoginFlow()

    await state.submitLogin(createForm(), vi.fn())

    expect(mocks.warning).toHaveBeenCalledWith('請先完成人機驗證')
    expect(mocks.login).not.toHaveBeenCalled()
    unmount()
  })

  it('已有登入請求時忽略重複送出', async () => {
    const isLoading = ref(true)
    mocks.useAuth.mockReturnValue({
      googleLogin: mocks.googleLogin,
      isLoading,
      login: mocks.login,
    })
    const form = createForm()
    const { state, unmount } = mountLoginFlow()

    await state.submitLogin(form, vi.fn())

    expect(form.validate).not.toHaveBeenCalled()
    expect(mocks.login).not.toHaveBeenCalled()
    unmount()
  })

  it('ensureLocalMirrorOwnership 完成前元件已卸載時，不再更新 auth store 或強制導頁', async () => {
    const payload = createTokenPayload()
    mocks.login.mockResolvedValue(payload)
    const deferred = createDeferred<void>()
    mocks.ensureLocalMirrorOwnership.mockReturnValue(deferred.promise)
    const { state, unmount } = mountLoginFlow()
    state.loginForm.username = 'william'
    state.loginForm.password = 'secret'
    state.turnstileToken.value = 'turnstile-token'

    const submitPromise = state.submitLogin(createForm(), vi.fn())
    unmount()
    deferred.resolve()
    await submitPromise

    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(mocks.redirectAfterAuthLogin).not.toHaveBeenCalled()
  })

  it('API 已成功、等待 owner 交接（wipe）期間仍視為送出中，重複送出被忽略且按鈕維持 loading', async () => {
    mocks.login.mockResolvedValue(createTokenPayload())
    const deferred = createDeferred<void>()
    mocks.ensureLocalMirrorOwnership.mockReturnValue(deferred.promise)
    const { state, unmount } = mountLoginFlow()
    state.loginForm.username = 'william'
    state.loginForm.password = 'secret'
    state.turnstileToken.value = 'turnstile-token'

    const first = state.submitLogin(createForm(), vi.fn())
    await vi.waitFor(() => expect(mocks.ensureLocalMirrorOwnership).toHaveBeenCalled())
    expect(state.isLoading.value).toBe(true) // useAuth 的 loading 此時已解除，仍要維持 loading
    await state.submitLogin(createForm(), vi.fn())

    expect(mocks.login).toHaveBeenCalledTimes(1)
    deferred.resolve()
    await first
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('expired query 只提示一次並從網址移除旗標', () => {
    mocks.route.query = { expired: '1' }
    const { unmount } = mountLoginFlow()

    expect(mocks.warning).toHaveBeenCalledWith('登入已過期，請重新登入')
    expect(mocks.replace).toHaveBeenCalledWith({ path: '/login', query: {} })
    unmount()
  })
  it('本機 owner 交接失敗時阻擋狀態更新、重設驗證並允許重試', async () => {
    const failure = new Error('storage blocked')
    mocks.login.mockResolvedValue(createTokenPayload())
    mocks.ensureLocalMirrorOwnership.mockRejectedValueOnce(failure)
    const { state, unmount } = mountLoginFlow()
    state.loginForm.password = 'secret'
    state.turnstileToken.value = 'token'
    const reset = vi.fn()
    await expect(state.submitLogin(createForm(), reset)).resolves.toBeUndefined()
    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.errorToast).toHaveBeenCalledWith(failure, '無法準備本機資料，請稍後重新登入')
    expect(state.loginForm.password).toBe('')
    expect(state.turnstileToken.value).toBe('')
    expect(reset).toHaveBeenCalledOnce()
    expect(state.isLoading.value).toBe(false)
    state.turnstileToken.value = 'new-token'
    await state.submitLogin(createForm(), reset)
    expect(mocks.loginSuccess).toHaveBeenCalledOnce()
    unmount()
  })

  it('換帳號時使用者取消清除本機資料：撤銷剛建立的 session、不更新 auth store 也不導頁，允許重試', async () => {
    mocks.login.mockResolvedValue(createTokenPayload())
    mocks.ensureLocalMirrorOwnership.mockResolvedValueOnce('cancelled')
    const { state, unmount } = mountLoginFlow()
    state.loginForm.password = 'secret'
    state.turnstileToken.value = 'token'
    const reset = vi.fn()

    await state.submitLogin(createForm(), reset)

    expect(mocks.abortLoginAfterCancelledAccountSwitch).toHaveBeenCalledOnce()
    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.redirectAfterAuthLogin).not.toHaveBeenCalled()
    expect(state.loginForm.password).toBe('')
    expect(state.turnstileToken.value).toBe('')
    expect(reset).toHaveBeenCalledOnce()
    expect(state.isLoading.value).toBe(false)
    unmount()
  })
})
