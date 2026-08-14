import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AccessLogQueryParams,
  BulkGrantModuleData,
  BulkGrantModuleResult,
  SystemModuleItem,
  UpdateSystemModuleData,
  UserModuleAccessItem,
} from '../types'

export const adminModuleAPI = {
  listModules: () => request.get<SystemModuleItem[]>('/v1/admin/modules/'),

  updateModule: (id: number, data: UpdateSystemModuleData) =>
    request.patch<SystemModuleItem>(`/v1/admin/modules/${id}`, data),

  // User module permissions
  grantModule: (userId: number, moduleCode: string) =>
    request.post<UserModuleAccessItem>(`/v1/admin/modules/users/${userId}/modules/grant`, {
      module_code: moduleCode,
    }),

  revokeModule: (userId: number, moduleCode: string) =>
    request.post<UserModuleAccessItem>(`/v1/admin/modules/users/${userId}/modules/revoke`, {
      module_code: moduleCode,
    }),

  grantModuleBulk: (data: BulkGrantModuleData) =>
    request.post<BulkGrantModuleResult>('/v1/admin/modules/grant-bulk', data),

  // Access logs
  listAccessLogs: (params?: AccessLogQueryParams) =>
    request.get<PaginatedData<UserModuleAccessItem>>('/v1/admin/modules/access-logs', { params }),
}
