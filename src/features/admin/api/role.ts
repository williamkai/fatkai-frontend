// src/api/admin/role.ts
import request from '@/core/request'
import type { CreateRoleData, RoleItem, UpdateRoleData } from '../types'

export const adminRoleAPI = {
  list: () => {
    return request.get<RoleItem[]>('/v1/admin/roles/')
  },

  create: (data: CreateRoleData) => {
    return request.post<RoleItem>('/v1/admin/roles/', data)
  },

  update: (id: number, data: UpdateRoleData) => {
    return request.patch<RoleItem>(`/v1/admin/roles/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/admin/roles/${id}`)
  },
}
