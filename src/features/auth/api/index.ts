import request from '@/core/request'
import type {
  LoginData,
  TokenPayload,
  RegisterData,
  VerifyEmailData,
  ResendVerificationData,
} from '../types'

export const authAPI = {
  login: (data: LoginData) => {
    return request.post<TokenPayload>('/v1/auth/login', data)
  },
  register: (data: RegisterData) => {
    return request.post<Record<string, string>>('/v1/users/register', data)
  },
  verifyEmail: (data: VerifyEmailData) => {
    return request.post<Record<string, string>>('/v1/auth/verify-email', data)
  },
  resendVerification: (data: ResendVerificationData) => {
    return request.post<Record<string, string>>('/v1/auth/resend-verification', data)
  },
}
