import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type {
  LoginData,
  RegisterData,
  ResendVerificationData,
  TokenPayload,
  UserInfo,
  CompleteRegistrationData,
} from '../types'
import { useAuth } from './useAuth'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  disablePush: vi.fn().mockResolvedValue(true),
  googleCallback: vi.fn(),
  googleLogin: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
  resendVerification: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  storeLogout: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  completeRegistration: vi.fn(),
}))

vi.mock('../api', () => ({
  authAPI: {
    googleCallback: mocks.googleCallback,
    googleLogin: mocks.googleLogin,
    login: mocks.login,
    logout: mocks.logout,
    register: mocks.register,
    resendVerification: mocks.resendVerification,
    completeRegistration: mocks.completeRegistration,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    logout: mocks.storeLogout,
  }),
}))

vi.mock('@/features/notification/composables/usePushNotifications', () => ({
  usePushNotifications: () => ({
    isSupported: { value: false },
    isSubscribed: { value: false },
    isLoading: { value: false },
    permission: { value: 'default' },
    enable: vi.fn(),
    disable: mocks.disablePush,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  reject: (reason?: unknown) => void
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let reject: (reason?: unknown) => void = () => undefined
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    reject = rejectPromise
    resolve = resolvePromise
  })
  return { promise, reject, resolve }
}

function createUser(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    nickname: '威廉',
    role_name: 'user',
    gender: 'male',
    active_modules: ['NOTE'],
    ...overrides,
  }
}

function createTokenPayload(user: UserInfo = createUser()): TokenPayload {
  return {
    user,
  }
}

const loginData: LoginData = {
  username: 'william',
  password: 'secret',
  turnstile_token: 'turnstile-token',
}

const registerData: RegisterData = {
  username: 'william',
  email: 'william@example.com',
  turnstile_token: 'turnstile-token',
}

const completeRegistrationData: CompleteRegistrationData = {
  token: 'verify-token',
  password: 'SafePassword1',
}

const resendVerificationData: ResendVerificationData = {
  email: 'william@example.com',
  turnstile_token: 'turnstile-token',
}

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    window.location.hash = ''
  })

  it('登入期間維持 loading，成功後回傳 payload 並顯示單一成功訊息', async () => {
    const deferred = createDeferred<{ result: boolean; data: TokenPayload }>()
    const payload = createTokenPayload()
    mocks.login.mockReturnValue(deferred.promise)
    const auth = useAuth()

    const pending = auth.login(loginData)

    expect(auth.isLoading.value).toBe(true)
    expect(mocks.login).toHaveBeenCalledWith(loginData)

    deferred.resolve({ result: true, data: payload })
    await expect(pending).resolves.toEqual(payload)

    expect(auth.isLoading.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('登入成功')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('登入失敗時回傳 null、結束 loading 並交由共用錯誤回饋處理', async () => {
    const error = new Error('Login failed')
    mocks.login.mockRejectedValue(error)
    const auth = useAuth()

    await expect(auth.login(loginData)).resolves.toBeNull()

    expect(auth.isLoading.value).toBe(false)
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '登入失敗')
  })

  it('後端 logout 失敗時保留前端 session，避免使用者誤以為伺服器 Cookie 已清除', async () => {
    const error = new Error('Logout revocation failed')
    mocks.logout.mockRejectedValue(error)
    const auth = useAuth()

    await auth.logout()

    expect(auth.isLoading.value).toBe(false)
    expect(mocks.storeLogout).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '登出尚未完成，請稍後再試',
    )
  })

  it('登出時先取消本裝置的推播訂閱，取消完成後才呼叫後端 logout API', async () => {
    // 必須在 authAPI.logout() 清 Cookie 之前完成取消訂閱，否則取消訂閱打的 API 會變成未認證請求
    const deferred = createDeferred<boolean>()
    mocks.disablePush.mockReturnValueOnce(deferred.promise)
    mocks.logout.mockResolvedValueOnce({ result: false, message: '業務拒絕', data: null })
    const auth = useAuth()

    const pending = auth.logout()

    expect(mocks.disablePush).toHaveBeenCalledOnce()
    expect(mocks.logout).not.toHaveBeenCalled()

    deferred.resolve(true)
    await pending

    expect(mocks.logout).toHaveBeenCalledOnce()
  })

  it('推播訂閱未清除時，確認仍要登出後才呼叫後端 logout API', async () => {
    mocks.disablePush.mockResolvedValueOnce(false)
    mocks.confirm.mockResolvedValueOnce('confirm')
    mocks.logout.mockResolvedValueOnce({ result: true, data: {} })
    const auth = useAuth()
    const originalLocation = window.location
    const fakeLocation = { href: '' } as Location
    Object.defineProperty(window, 'location', { value: fakeLocation, writable: true })

    try {
      await auth.logout()

      expect(mocks.disablePush).toHaveBeenCalledWith({ showFeedback: false })
      expect(mocks.confirm).toHaveBeenCalledWith(
        '目前無法確認本裝置的推播訂閱已清除。若仍有有效訂閱，登出後可能仍會收到推播通知。仍要登出嗎？',
        '推播訂閱尚未清除',
        {
          confirmButtonText: '仍要登出',
          cancelButtonText: '返回',
          type: 'warning',
        },
      )
      expect(mocks.logout).toHaveBeenCalledOnce()
      expect(mocks.storeLogout).toHaveBeenCalledOnce()
      expect(mocks.success).toHaveBeenCalledTimes(1)
      expect(mocks.success).toHaveBeenCalledWith('已登出')
      expect(fakeLocation.href).toBe('/login')
    } finally {
      Object.defineProperty(window, 'location', { value: originalLocation, writable: true })
    }
  })

  it('推播訂閱未清除時取消確認會保留登入狀態', async () => {
    mocks.disablePush.mockResolvedValueOnce(false)
    mocks.confirm.mockRejectedValueOnce('cancel')
    const auth = useAuth()

    await auth.logout()

    expect(mocks.confirm).toHaveBeenCalledOnce()
    expect(mocks.logout).not.toHaveBeenCalled()
    expect(mocks.storeLogout).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(auth.isLoading.value).toBe(false)
  })

  it('啟動 Google 登入時先保存 OAuth state 再導向授權網址', async () => {
    // jsdom 不支援跨網域的真實導航，改以可寫入的假 location 物件驗證有嘗試賦值
    const originalLocation = window.location
    const fakeLocation = { href: '' } as Location
    Object.defineProperty(window, 'location', { value: fakeLocation, writable: true })

    const authorizationUrl = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test'
    mocks.googleLogin.mockResolvedValue({
      result: true,
      data: {
        authorization_url: authorizationUrl,
        state: 'oauth-state',
      },
    })
    const auth = useAuth()

    try {
      await auth.googleLogin()

      expect(sessionStorage.getItem('google_oauth_state')).toBe('oauth-state')
      expect(window.location.href).toBe(authorizationUrl)
      expect(auth.isLoading.value).toBe(true)
      expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'location', { value: originalLocation, writable: true })
    }
  })

  it('Google 登入授權網址來源非 accounts.google.com 時拒絕導向並提示錯誤', async () => {
    const maliciousUrl = 'https://evil.example.com/phishing'
    mocks.googleLogin.mockResolvedValue({
      result: true,
      data: {
        authorization_url: maliciousUrl,
        state: 'oauth-state',
      },
    })
    const auth = useAuth()
    const originalHref = window.location.href

    await auth.googleLogin()

    expect(window.location.href).toBe(originalHref)
    expect(mocks.error).toHaveBeenCalledWith('Google 登入失敗：驗證位址異常')
    expect(auth.isLoading.value).toBe(false)
  })

  it('Google callback 失敗時回傳 null、結束 loading 並保留 API 錯誤語意', async () => {
    const error = new Error('OAuth callback failed')
    mocks.googleCallback.mockRejectedValue(error)
    const auth = useAuth()

    await expect(auth.googleCallback('code', 'state')).resolves.toBeNull()

    expect(auth.isLoading.value).toBe(false)
    expect(mocks.googleCallback).toHaveBeenCalledWith({ code: 'code', state: 'state' })
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, 'Google 登入驗證失敗')
  })

  it('註冊成功不重複顯示 toast，失敗則交由共用 feedback', async () => {
    mocks.register.mockResolvedValueOnce({ result: true, data: {} })
    const auth = useAuth()

    await expect(auth.register(registerData)).resolves.toBe(true)
    expect(mocks.success).not.toHaveBeenCalled()

    const error = new Error('Register failed')
    mocks.register.mockRejectedValueOnce(error)
    await expect(auth.register(registerData)).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '註冊失敗')
    expect(auth.isLoading.value).toBe(false)
  })

  it('完成註冊失敗只由結果頁呈現，不額外顯示 toast；依狀態碼分類結果', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const failWith = (status: number, code: string, message: string): AppError =>
      new AppError({ message, code, status, handled: false })
    const auth = useAuth()

    mocks.completeRegistration.mockRejectedValueOnce(
      failWith(401, 'AUTH_FAILED', '驗證連結無效或已過期'),
    )
    await expect(auth.completeRegistration(completeRegistrationData)).resolves.toEqual({
      status: 'invalid-link',
      message: '驗證連結無效或已過期',
    })

    mocks.completeRegistration.mockRejectedValueOnce(
      failWith(409, 'RES_CONFLICT', '此 Email 已完成註冊，請直接登入'),
    )
    await expect(auth.completeRegistration(completeRegistrationData)).resolves.toEqual({
      status: 'rejected',
      message: '此 Email 已完成註冊，請直接登入',
    })

    mocks.completeRegistration.mockRejectedValueOnce(
      failWith(422, 'VALIDATION_ERROR', '密碼必須包含至少一個大寫字母'),
    )
    await expect(auth.completeRegistration(completeRegistrationData)).resolves.toEqual({
      status: 'retryable',
      message: '密碼必須包含至少一個大寫字母',
    })

    expect(warning).toHaveBeenCalledWith(
      '[completeRegistration]',
      'AUTH_FAILED',
      '驗證連結無效或已過期',
      {
        handled: false,
      },
    )
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(auth.isLoading.value).toBe(false)
    warning.mockRestore()
  })

  it('完成註冊遇到非 AppError 的例外：視為可重試，保留表單', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.completeRegistration.mockRejectedValueOnce(new Error('boom'))
    const auth = useAuth()

    await expect(auth.completeRegistration(completeRegistrationData)).resolves.toEqual({
      status: 'retryable',
      message: '完成註冊失敗，請稍後再試',
    })
    expect(auth.isLoading.value).toBe(false)
    warning.mockRestore()
  })

  it('完成註冊成功回傳 success 且不產生重複 feedback', async () => {
    mocks.completeRegistration.mockResolvedValueOnce({ result: true, data: {} })
    const auth = useAuth()

    await expect(auth.completeRegistration(completeRegistrationData)).resolves.toEqual({
      status: 'success',
    })

    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('重送驗證信成功由頁面顯示狀態，失敗由共用 feedback 處理', async () => {
    mocks.resendVerification.mockResolvedValueOnce({ result: true, data: {} })
    const auth = useAuth()

    await expect(auth.resendVerification(resendVerificationData)).resolves.toBe(true)
    expect(mocks.success).not.toHaveBeenCalled()

    const error = new Error('Resend failed')
    mocks.resendVerification.mockRejectedValueOnce(error)
    await expect(auth.resendVerification(resendVerificationData)).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '重新發送失敗')
    expect(auth.isLoading.value).toBe(false)
  })

  it('所有 Auth 操作都拒絕 result=false，不寫 OAuth state、不清 session 且不誤報成功', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const failed = {
      result: false,
      message: '業務拒絕',
      data: null,
    }
    mocks.login.mockResolvedValueOnce(failed)
    mocks.logout.mockResolvedValueOnce(failed)
    mocks.register.mockResolvedValueOnce(failed)
    mocks.completeRegistration.mockResolvedValueOnce({ ...failed, code: 'VERIFY_REJECTED' })
    mocks.resendVerification.mockResolvedValueOnce(failed)
    mocks.googleLogin.mockResolvedValueOnce(failed)
    mocks.googleCallback.mockResolvedValueOnce(failed)
    const auth = useAuth()

    await expect(auth.login(loginData)).resolves.toBeNull()
    await auth.logout()
    await expect(auth.register(registerData)).resolves.toBe(false)
    await expect(auth.completeRegistration(completeRegistrationData)).resolves.toEqual({
      status: 'retryable',
      message: '業務拒絕',
    })
    await expect(auth.resendVerification(resendVerificationData)).resolves.toBe(false)
    await auth.googleLogin()
    await expect(auth.googleCallback('code', 'state')).resolves.toBeNull()

    expect(mocks.error).toHaveBeenCalledTimes(6)
    expect(warning).toHaveBeenCalledWith('[completeRegistration]', 'VERIFY_REJECTED', '業務拒絕')
    expect(mocks.storeLogout).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('google_oauth_state')).toBeNull()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(auth.isLoading.value).toBe(false)
    warning.mockRestore()
  })

  it('推播未清除且確認對話框發生例外時保留 session，交由單一錯誤回饋處理', async () => {
    const error = new Error('dialog unavailable')
    mocks.disablePush.mockResolvedValueOnce(false)
    mocks.confirm.mockRejectedValueOnce(error)
    const auth = useAuth()
    await auth.logout()
    expect(mocks.logout).not.toHaveBeenCalled()
    expect(mocks.storeLogout).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
      error,
      '登出尚未完成，請稍後再試',
    )
    expect(auth.isLoading.value).toBe(false)
  })

  it('Google 授權網址格式無效時阻擋導航，沒有保存 OAuth state', async () => {
    mocks.googleLogin.mockResolvedValueOnce({
      result: true,
      data: { authorization_url: '://invalid', state: 'state' },
    })
    const auth = useAuth()
    const href = window.location.href
    await auth.googleLogin()
    expect(window.location.href).toBe(href)
    expect(sessionStorage.getItem('google_oauth_state')).toBeNull()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('Google 登入失敗：驗證位址異常')
    expect(auth.isLoading.value).toBe(false)
  })

  it('Google 授權請求例外時回饋錯誤並解除 loading', async () => {
    const error = new Error('provider offline')
    mocks.googleLogin.mockRejectedValueOnce(error)
    const auth = useAuth()
    await auth.googleLogin()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
      error,
      'Google 登入失敗',
    )
    expect(sessionStorage.getItem('google_oauth_state')).toBeNull()
    expect(auth.isLoading.value).toBe(false)
  })

  it('Google callback 成功回傳使用者資料、傳遞 code/state 並解除 loading', async () => {
    const payload = createTokenPayload()
    mocks.googleCallback.mockResolvedValueOnce({ result: true, data: payload })
    const auth = useAuth()
    expect(await auth.googleCallback('code', 'state')).toEqual(payload)
    expect(mocks.googleCallback).toHaveBeenCalledExactlyOnceWith({ code: 'code', state: 'state' })
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('登入成功')
    expect(auth.isLoading.value).toBe(false)
  })
})
