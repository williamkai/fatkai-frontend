import type { components } from '@/core/types/generated/openapi'
import type { ModuleAccessStatus as CoreModuleAccessStatus } from '@/core/types'

// 體態目標型別屬 body-metric（身體數據）領域；此處 re-export 供 user／onboarding 沿用既有 import 路徑
export { GOAL_TYPE_LABEL } from '@/features/body-metric/types'
import type { BodyGoalType } from '@/features/body-metric/types'
export type { BodyGoalType }

export interface UserProfile {
  nickname: string | null
  purpose: string | null
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null
  avatar_url: string | null
  carbs_ratio: number
  protein_ratio: number
  fat_ratio: number
  goal_type: BodyGoalType
  calorie_offset: number
  target_weight_kg: number | null
  preferences?: UserPreferences
}

export interface DietLogPreferences {
  search_keywords?: string[]
}

export interface NotePreferences {
  tag_shortcuts?: string[]
}

export type FoodRecommendationPreferences = components['schemas']['FoodRecommendationPreferences']
export type FoodRecommendationPreferencesPatch =
  components['schemas']['FoodRecommendationPreferencesPatch']

export interface UserPreferences {
  version?: number
  food_recommendation?: FoodRecommendationPreferences | null
  diet_log?: DietLogPreferences | null
  note?: NotePreferences | null
}

export interface UserPreferencesPatch {
  food_recommendation?: FoodRecommendationPreferencesPatch
  diet_log?: {
    search_keywords?: string[]
  }
  note?: {
    tag_shortcuts?: string[]
  }
}

export interface UserDetail {
  id: number
  user_uuid: string
  /** Google 登入使用者可能沒有 username（後端 `username: str | None`） */
  username: string | null
  email: string
  is_active: boolean
  role_name: string
  /** 目前開通的模組代碼；GET /v1/users/me 會帶，部分 PATCH 回應可能省略 */
  active_modules?: string[]
  profile: UserProfile | null
}

export type ModuleAccessStatus = `${CoreModuleAccessStatus}`

export interface AvailableModule {
  code: string
  name: string
  description: string | null
  current_status: 'none' | ModuleAccessStatus
}

export interface ModuleApplyResult {
  status: ModuleAccessStatus
  detail: string
}

export interface UpdateProfileData {
  nickname?: string | null
  purpose?: string | null
  gender?: 'M' | 'F' | 'O' | null
  birthday?: string | null
  avatar_url?: string | null
  carbs_ratio?: number | null
  protein_ratio?: number | null
  fat_ratio?: number | null
  goal_type?: BodyGoalType | null
  calorie_offset?: number | null
  target_weight_kg?: number | null
  preferences?: UserPreferencesPatch
}
