/**
 * 全站共用型別：API 回應包、分頁、角色／模組列舉與導覽選單等精簡宣告。
 * 單一功能的請求／回應 DTO 請放在該 feature 的 `types/`。
 */
export interface ApiResponse<T = unknown> {
  result: boolean
  code?: string
  message?: string
  data: T
}

export interface PaginatedData<T> {
  items: T[]
  total: number
  page: number
  per_page: number
  total_pages: number
}

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

export enum ModuleAccessStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  REJECTED = 'rejected',
  REVOKED = 'revoked',
}

export enum SystemModuleCode {
  FOOD_LIB = 'FOOD_LIB',
  EXERCISE_LIB = 'EXERCISE_LIB',
  BODY_METRIC = 'BODY_METRIC',
  DIET_LOG = 'DIET_LOG',
  WORKOUT_LOG = 'WORKOUT_LOG',
  NOTE = 'NOTE',
  FILES = 'FILES',
  FINANCE = 'FINANCE',
  CHAT = 'CHAT',
  DATE_INVITE = 'DATE_INVITE',
}

export interface MenuLeafItem {
  name: string
  path: string
  children?: undefined
  requiredModule?: SystemModuleCode
  /** 須同時開通陣列內所有模組才顯示此選單項 */
  requiredModulesAll?: SystemModuleCode[]
}

export interface MenuGroupItem {
  name: string
  path?: undefined
  children: MenuLeafItem[]
}

export type MenuItem = MenuLeafItem | MenuGroupItem

export enum ActivityLevel {
  SEDENTARY = 'sedentary',
  LIGHT = 'light',
  MODERATE = 'moderate',
  ACTIVE = 'active',
  VERY_ACTIVE = 'very_active',
}
