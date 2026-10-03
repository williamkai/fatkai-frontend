import type { ModuleAccessStatus } from '@/core/types'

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
  status: `${ModuleAccessStatus}`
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

export const BULK_GRANT_MODULE_MAX_USERS = 100

export interface BulkGrantModuleData {
  module_code: string
  /** 必填，1 至 BULK_GRANT_MODULE_MAX_USERS 筆；後端已不支援省略代表全部使用者 */
  user_ids: number[]
}

export interface BulkGrantModuleResult {
  granted_count: number
  already_active_count: number
  failed_count: number
  total_user_count: number
}
