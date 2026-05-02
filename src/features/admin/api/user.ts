import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type { AdminUserItem, AdminUserQueryParams, UpdateAdminUserStatusData } from '../types'

export const adminUserAPI = {
  list: (params?: AdminUserQueryParams) => {
    return request.get<PaginatedData<AdminUserItem>>('/v1/admin/users/', { params })
  },

  updateStatus: (id: number, data: UpdateAdminUserStatusData) => {
    return request.patch<AdminUserItem>(`/v1/admin/users/${id}/status`, data)
  },
}
