import request from '@/core/http/request'
import type { RoleItem, UpdateRoleData } from '../types'

export const adminRoleAPI = {
  list: () => {
    return request.get<RoleItem[]>('/v1/admin/roles/')
  },

  update: (id: number, data: UpdateRoleData) => {
    return request.patch<RoleItem>(`/v1/admin/roles/${id}`, data)
  },
}
