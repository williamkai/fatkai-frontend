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

export enum SystemModuleCode {
  DIET_LOG = 'DIET_LOG',
  FOOD_LIB = 'FOOD_LIB',
  WORKOUT_LOG = 'WORKOUT_LOG',
  EXERCISE_LIB = 'EXERCISE_LIB',
  NOTE = 'NOTE',
  FILE = 'FILE',
}

export interface MenuItem {
  name: string
  path?: string
  children?: MenuItem[]
  requiredModule?: SystemModuleCode
}
