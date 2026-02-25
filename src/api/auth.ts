// src/api/auth.ts
import service from '@/utils/request'
// 這裡不需要引入 ApiResponse，因為 service 已經處理了

// --- 資料介面定義 ---

export interface UserInfo {
  id: number
  user_uuid: string
  username: string
  nickname: string
  role_id: number
}

export interface LoginPayload {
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
    // 這裡 service.post<LoginPayload> 會回傳 Promise<ApiResponse<LoginPayload>>
    return service.post<LoginPayload>('/v1/auth/login', data)
  },

  refreshToken: (data: RefreshData) => {
    return service.post<RefreshPayload>('/v1/auth/refresh', data)
  },

  logout: () => {
    return service.post<void>('/v1/auth/logout')
  },
}
