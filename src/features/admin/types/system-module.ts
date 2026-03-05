// 對應後端 SystemModuleRead
export interface SystemModuleItem {
  id: number
  code: string
  name: string
  description: string | null
  is_active: boolean
}

// 對應後端 UserModuleAccessRead
export interface UserModuleAccessItem {
  id: number
  user_id: number
  module_id: number
  status: 'active' | 'pending' | 'rejected'
  admin_note: string | null
  created_at: string
  updated_at: string
  module_code: string
  module_name: string
  username: string | null
  email: string
}

// ==========================================
//  2. Input Interfaces
// ==========================================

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
