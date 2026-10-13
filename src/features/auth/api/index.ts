import request from '@/core/http/request'
import type {
  LoginData,
  RefreshPayload,
  RefreshTokenInput,
  RegisterData,
  ResendVerificationData,
  TokenPayload,
  CompleteRegistrationData,
  GoogleLoginUrlResponse,
  GoogleCallbackData,
} from '../types'

export const authAPI = {
  login: (data: LoginData) => {
    return request.post<TokenPayload>('/v1/auth/login', data)
  },

  /** 換證：後端從 DB 重簽 token，與攔截器內 refresh 為同一路徑 */
  refresh: (data: RefreshTokenInput = {}) => {
    return request.post<RefreshPayload>('/v1/auth/refresh', data)
  },
  register: (data: RegisterData) => {
    return request.post<Record<string, string>>('/v1/users/register', data)
  },
  completeRegistration: (data: CompleteRegistrationData) => {
    return request.post<Record<string, string>>('/v1/auth/complete-registration', data)
  },
  resendVerification: (data: ResendVerificationData) => {
    return request.post<Record<string, string>>('/v1/auth/resend-verification', data)
  },
  logout: () => request.post<Record<string, string>>('/v1/auth/logout'),

  googleLogin: () => request.get<GoogleLoginUrlResponse>('/v1/auth/google/login'),

  googleCallback: (data: GoogleCallbackData) => {
    return request.post<TokenPayload>('/v1/auth/google/callback', data)
  },
}
