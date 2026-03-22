// src/api/user.ts
import request from '@/core/request'
import type { AvailableModule, RegisterData, UpdateProfileData, UserDetail } from '../types'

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
