import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  GoogleCallbackData,
  LoginData,
  RegisterData,
  ResendVerificationData,
  VerifyEmailData,
} from '../types'
import { authAPI } from './index'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
    post: mocks.post,
  },
}))

describe('authAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('login 傳送帳密與 Turnstile token', () => {
    const payload: LoginData = {
      username: 'william',
      password: 'SafePassword1',
      turnstile_token: 'turnstile-token',
    }

    authAPI.login(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/auth/login', payload)
  })

  it('refresh 預設使用空 Cookie payload，也保留明確輸入契約', () => {
    authAPI.refresh()
    authAPI.refresh({ refresh_token: 'legacy-token' })

    expect(mocks.post).toHaveBeenNthCalledWith(1, '/v1/auth/refresh', {})
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/v1/auth/refresh', {
      refresh_token: 'legacy-token',
    })
  })

  it('register 傳送註冊與人機驗證資料', () => {
    const payload: RegisterData = {
      username: 'william',
      email: 'william@example.com',
      password: 'SafePassword1',
      turnstile_token: 'turnstile-token',
    }

    authAPI.register(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/users/register', payload)
  })

  it('verifyEmail 與 resendVerification 使用正確 endpoint', () => {
    const verifyPayload: VerifyEmailData = { token: 'verify-token' }
    const resendPayload: ResendVerificationData = {
      email: 'william@example.com',
      turnstile_token: 'turnstile-token',
    }

    authAPI.verifyEmail(verifyPayload)
    authAPI.resendVerification(resendPayload)

    expect(mocks.post).toHaveBeenNthCalledWith(1, '/v1/auth/verify-email', verifyPayload)
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/v1/auth/resend-verification', resendPayload)
  })

  it('logout 與 Google login 使用 Cookie session endpoints', () => {
    authAPI.logout()
    authAPI.googleLogin()

    expect(mocks.post).toHaveBeenCalledWith('/v1/auth/logout')
    expect(mocks.get).toHaveBeenCalledWith('/v1/auth/google/login')
  })

  it('Google callback 傳送 OAuth code 與 state', () => {
    const payload: GoogleCallbackData = {
      code: 'oauth-code',
      state: 'oauth-state',
    }

    authAPI.googleCallback(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/auth/google/callback', payload)
  })
})
