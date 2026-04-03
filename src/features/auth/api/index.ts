import service from '@/core/request'
import type {
  LoginData,
  TokenPayload,
  RegisterData,
  VerifyEmailData,
  ResendVerificationData,
} from '../types'

export const authAPI = {
  login: (data: LoginData) => {
    return service.post<TokenPayload>('/v1/auth/login', data)
  },
  register: (data: RegisterData) => {
    return service.post<Record<string, string>>('/v1/users/register', data)
  },
  verifyEmail: (data: VerifyEmailData) => {
    return service.post<Record<string, string>>('/v1/auth/verify-email', data)
  },
  resendVerification: (data: ResendVerificationData) => {
    return service.post<Record<string, string>>('/v1/auth/resend-verification', data)
  },
}
