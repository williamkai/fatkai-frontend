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

export interface BulkGrantModuleData {
  module_code: string
  /** 省略或 null 代表開通給全部使用者；帶入清單則只開通給指定對象 */
  user_ids?: number[] | null
}

export interface BulkGrantModuleResult {
  granted_count: number
  already_active_count: number
  failed_count: number
  total_user_count: number
}
