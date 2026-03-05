// ==========================================
//  1. Response Interfaces
// ==========================================

export interface UserProfileSimple {
  nickname: string | null
  purpose: string | null
  gender: string | null
  avatar_url: string | null
}

export interface UserModuleAccessSimple {
  module_code: string
  module_name: string
  status: 'active' | 'pending' | 'rejected' // 依據後端 Literal 定義限制
}

// 對應後端 UserReadAdmin
export interface AdminUserItem {
  id: number
  user_uuid: string
  username: string | null
  email: string
  is_active: boolean
  created_at: string
  role_id: number
  role_name: string
  profile: UserProfileSimple | null
  module_access: UserModuleAccessSimple[]
}

// ==========================================
//  2. Input Interfaces
// ==========================================

// 對應後端 AdminUserSearchParams
export interface AdminUserQueryParams {
  keyword?: string | null
  is_active?: boolean | null
  role_id?: number | null
  page?: number
  per_page?: number
}

// 對應後端 UserUpdateAdmin
export interface UpdateAdminUserStatusData {
  is_active?: boolean | null
  role_id?: number | null
}
