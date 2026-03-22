// src/api/admin/user.ts
import request from '@/core/request'
import type { PaginatedData } from '@/core/types'
import type { AdminUserItem, AdminUserQueryParams, UpdateAdminUserStatusData } from '../types'

export const adminUserAPI = {
  /**
   * 取得使用者列表
   * GET /v1/admin/users/
   */
  list: (params?: AdminUserQueryParams) => {
    return request.get<PaginatedData<AdminUserItem>>('/v1/admin/users/', { params })
  },

  /**
   * 更新使用者狀態 (如: 停權、變更角色)
   * PATCH /v1/admin/users/:id/status
   */
  updateStatus: (id: number, data: UpdateAdminUserStatusData) => {
    return request.patch<AdminUserItem>(`/v1/admin/users/${id}/status`, data)
  },
}
