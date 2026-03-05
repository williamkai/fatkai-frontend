export interface RoleItem {
  id: number
  name: string
  display_name: string
  permissions: string[]
  is_default: boolean
}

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
