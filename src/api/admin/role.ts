// src/api/admin/role.ts
import request from '@/utils/request'

// ==========================================
//  1. Response Interfaces
// ==========================================

// 對應後端 UserRoleRead
export interface RoleItem {
  id: number
  name: string
  display_name: string
  permissions: string[]
  is_default: boolean
}

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface CreateRoleData {
  name: string
  display_name: string
  permissions?: string[]
  is_default?: boolean
}

export interface UpdateRoleData {
  display_name?: string | null
  permissions?: string[] | null
  is_default?: boolean | null
}

// ==========================================
//  3. API Functions
// ==========================================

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
