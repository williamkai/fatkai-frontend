import service from '@/core/request'
import type { LoginData, TokenPayload } from '../types'

export const authAPI = {
  login: (data: LoginData) => {
    return service.post<TokenPayload>('/v1/auth/login', data)
  },
}
