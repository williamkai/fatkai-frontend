import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AccessLogQueryParams,
  CreateSystemModuleData,
  SystemModuleItem,
  UpdateSystemModuleData,
  UserModuleAccessItem,
} from '../types'

export const adminModuleAPI = {
  // Module CRUD
  listModules: () =>
    request.get<SystemModuleItem[]>('/v1/admin/modules'),

  createModule: (data: CreateSystemModuleData) =>
    request.post<SystemModuleItem>('/v1/admin/modules', data),

  updateModule: (id: number, data: UpdateSystemModuleData) =>
    request.patch<SystemModuleItem>(`/v1/admin/modules/${id}`, data),

  deleteModule: (id: number) =>
    request.delete<boolean>(`/v1/admin/modules/${id}`),

  // User module permissions
  getUserModules: (userId: number) =>
    request.get<UserModuleAccessItem[]>(`/v1/admin/modules/users/${userId}/modules`),

  grantModule: (userId: number, moduleCode: string) =>
    request.post<UserModuleAccessItem>(`/v1/admin/modules/users/${userId}/modules/grant`, {
      module_code: moduleCode,
    }),

  revokeModule: (userId: number, moduleCode: string) =>
    request.post<UserModuleAccessItem>(`/v1/admin/modules/users/${userId}/modules/revoke`, {
      module_code: moduleCode,
    }),

  // Access logs
  listAccessLogs: (params?: AccessLogQueryParams) =>
    request.get<PaginatedData<UserModuleAccessItem>>('/v1/admin/modules/access-logs', { params }),
}
