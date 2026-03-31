export interface ApiResponse<T = unknown> {
  result: boolean
  code?: string
  message?: string
  data: T
  status_code?: number
}

export interface PaginatedData<T> {
  items: T[]
  total: number
  page: number
  per_page: number
  total_pages: number
}

export type FoodScope = 'all' | 'mine' | 'smart'
export type ExerciseScope = 'all' | 'mine' | 'smart'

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
  FILE = 'FILE',
}

export interface MenuItem {
  name: string
  path?: string
  children?: MenuItem[]
  requiredModule?: SystemModuleCode
}

export enum ActivityLevel {
  SEDENTARY = 'sedentary',
  LIGHT = 'light',
  MODERATE = 'moderate',
  ACTIVE = 'active',
  VERY_ACTIVE = 'very_active',
  EXTRA_ACTIVE = 'extra_active',
}
