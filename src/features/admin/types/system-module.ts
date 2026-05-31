export interface SystemModuleItem {
  id: number
  code: string
  name: string
  description: string | null
  is_active: boolean
}

export interface UserModuleAccessItem {
  id: number
  user_id: number
  module_id: number
  status: 'active' | 'pending' | 'rejected' | 'revoked'
  admin_note: string | null
  created_at: string
  updated_at: string
  module_code: string
  module_name: string
  username: string | null
  email: string
}

export interface CreateSystemModuleData {
  code: string
  name: string
  description?: string | null
}

export interface UpdateSystemModuleData {
  name?: string | null
  description?: string | null
  is_active?: boolean | null
}

export interface AccessLogQueryParams {
  keyword?: string | null
  module_code?: string | null
  status?: string | null
  page?: number
  per_page?: number
}
