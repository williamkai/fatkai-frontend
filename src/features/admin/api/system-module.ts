// src/api/admin/system-module.ts
import request from '@/core/request'
import type { PaginatedData } from '@/core/types'
import type {
  AccessLogQueryParams,
  CreateSystemModuleData,
  SystemModuleItem,
  UpdateSystemModuleData,
  UserModuleAccessItem,
} from '../types'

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
    return request.get<PaginatedData<UserModuleAccessItem>>('/v1/admin/modules/access-logs', {
      params,
    })
  },
}
