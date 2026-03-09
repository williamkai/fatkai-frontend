import service from '@/core/request'
import type { LoginData, RefreshData, TokenPayload } from '../types'

export const authAPI = {
  login: (data: LoginData) => {
    return service.post<TokenPayload>('/v1/auth/login', data)
  },

  refreshToken: (data: RefreshData) => {
    return service.post<TokenPayload>('/v1/auth/refresh', data)
  },
}
