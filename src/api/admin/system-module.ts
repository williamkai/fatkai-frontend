// src/api/admin/system-module.ts
import request from '@/utils/request'
import type { PaginatedData } from '@/utils/types'

// ==========================================
//  1. Response Interfaces
// ==========================================

// 對應後端 SystemModuleRead
export interface SystemModuleItem {
  id: number
  code: string
  name: string
  description: string | null
  is_active: boolean
}

// 對應後端 UserModuleAccessRead
export interface UserModuleAccessItem {
  id: number
  user_id: number
  module_id: number
  status: 'active' | 'pending' | 'rejected'
  admin_note: string | null
  created_at: string
  updated_at: string
  module_code: string
  module_name: string
  username: string | null
  email: string
}

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface CreateSystemModuleData {
  code: string
  name: string
  description?: string | null
}

export interface UpdateSystemModuleData {
  name?: string | null
  description?: string | null
  is_active?: boolean | null
}

export interface AccessLogQueryParams {
  keyword?: string | null
  module_code?: string | null
  status?: string | null
  page?: number
  per_page?: number
}

// ==========================================
//  3. API Functions
// ==========================================

export const adminModuleAPI = {
  // --- 模組本身管理 ---
  listModules: () => {
    return request.get<SystemModuleItem[]>('/v1/admin/modules/modules') // 注意: 後端路由是 /admin/modules/modules
  },

  createModule: (data: CreateSystemModuleData) => {
    return request.post<SystemModuleItem>('/v1/admin/modules/modules', data)
  },

  updateModule: (id: number, data: UpdateSystemModuleData) => {
    return request.patch<SystemModuleItem>(`/v1/admin/modules/modules/${id}`, data)
  },

  deleteModule: (id: number) => {
    return request.delete<boolean>(`/v1/admin/modules/modules/${id}`)
  },

  // --- 使用者授權管理 ---
  getUserModules: (userId: number) => {
    return request.get<UserModuleAccessItem[]>(`/v1/admin/modules/users/${userId}/modules`)
  },

  grantModule: (userId: number, moduleCode: string) => {
    // 配合後端 Body(embed=True)
    return request.post<UserModuleAccessItem>(`/v1/admin/modules/users/${userId}/modules/grant`, {
      module_code: moduleCode,
    })
  },

  revokeModule: (userId: number, moduleCode: string) => {
    return request.post<UserModuleAccessItem>(`/v1/admin/modules/users/${userId}/modules/revoke`, {
      module_code: moduleCode,
    })
  },

  listAccessLogs: (params?: AccessLogQueryParams) => {
    // 注意：後端定義 size，但我們全域統一用 per_page，這裡需做映射，或修改後端 System_module.py 的 Query(size)
    // 建議將後端參數改為 per_page，此處先以 per_page 傳送
    return request.get<PaginatedData<UserModuleAccessItem>>('/v1/admin/modules/access-logs', { params })
  },
}
