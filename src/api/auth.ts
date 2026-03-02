// src/api/auth.ts
import service from '@/utils/request'

// --- 資料介面定義 ---

export interface UserInfo {
  id: number
  user_uuid: string
  username: string
  nickname?: string | null
  role_name: string
  active_modules: string[]
}

export interface TokenPayload {
  access_token: string
  refresh_token: string
  token_type: string
  user: UserInfo
}

export interface RefreshPayload {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface LoginData {
  username: string
  password: string
}

export interface RefreshData {
  refresh_token: string
}

// --- API 實作 ---

export const authAPI = {
  login: (data: LoginData) => {
    return service.post<TokenPayload>('/v1/auth/login', data)
  },

  refreshToken: (data: RefreshData) => {
    return service.post<TokenPayload>('/v1/auth/refresh', data)
  },
}
