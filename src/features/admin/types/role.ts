import type { UserRole } from '@/core/types'

export interface RoleItem {
  id: number
  name: UserRole
  display_name: string
  permissions: string[]
  is_default: boolean
}

export interface UpdateRoleData {
  display_name?: string
  permissions?: string[]
  is_default?: boolean
}
