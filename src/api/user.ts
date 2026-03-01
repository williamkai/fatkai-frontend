// src/api/user.ts
import request from '@/utils/request'

// ==========================================
//  1. Response Interfaces
// ==========================================

export interface UserProfile {
  nickname: string | null
  purpose: string | null
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null // YYYY-MM-DD
  avatar_url: string | null
}

// 對應後端 UserRead
export interface UserDetail {
  id: number
  user_uuid: string
  username: string
  email: string
  is_active: boolean
  role_name: string
  profile: UserProfile | null
}

// 對應後端 AvailableModuleRead
export interface AvailableModule {
  code: string
  name: string
  description: string | null
  current_status: 'none' | 'pending' | 'active' | 'rejected'
}

// ==========================================
//  2. Input Interfaces
// ==========================================

// 對應後端 UserCreate
export interface RegisterData {
  username: string
  email: string
  password: string
}

// 對應後端 UserProfileUpdate
export interface UpdateProfileData {
  nickname?: string | null
  purpose?: string | null
  gender?: 'M' | 'F' | 'O' | null
  birthday?: string | null // YYYY-MM-DD
  avatar_url?: string | null
}

// ==========================================
//  3. API Functions
// ==========================================

export const userAPI = {
  /**
   * 註冊新使用者
   * POST /v1/users/
   */
  register: (data: RegisterData) => {
    return request.post<UserDetail>('/v1/users/', data)
  },

  /**
   * 取得個人資料
   * GET /v1/users/me
   */
  getMe: () => {
    return request.get<UserDetail>('/v1/users/me')
  },

  /**
   * 更新個人資料
   * PATCH /v1/users/me
   */
  updateMe: (data: UpdateProfileData) => {
    return request.patch<UserDetail>('/v1/users/me', data)
  },

  /**
   * 取得模組廣場列表
   * GET /v1/users/modules
   */
  getModules: () => {
    return request.get<AvailableModule[]>('/v1/users/modules')
  },

  /**
   * 申請開通模組
   * POST /v1/users/modules/:moduleCode/apply
   */
  applyModule: (moduleCode: string) => {
    // 後端回傳 ResponseSchema[str]，故泛型設定為 string
    return request.post<string>(`/v1/users/modules/${moduleCode}/apply`)
  },
}
