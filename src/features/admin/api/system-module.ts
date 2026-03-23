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

  getUserModules: (userId: number) => {
    return request.get<UserModuleAccessItem[]>(`/v1/admin/modules/users/${userId}/modules`)
  },

  grantModule: (userId: number, moduleCode: string) => {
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
    return request.get<PaginatedData<UserModuleAccessItem>>('/v1/admin/modules/access-logs', {
      params,
    })
  },
}
