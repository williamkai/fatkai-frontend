import type { ActivityLevel } from '@/core/types'
import type { BodyGoalType } from '@/features/user/types'

export type ViewMode = 'week' | 'month' | 'custom'

export interface BodyMetricItem {
  id: number
  record_date: string
  weight: number
  height: number | null
  body_fat: number | null
  activity_level: ActivityLevel | null
  bmr: number | null
  tdee: number | null
  goal_type: BodyGoalType
  calorie_offset: number
  target_calories: number | null
}

export interface CreateBodyMetricData {
  record_date?: string
  weight: number
  height?: number | null
  body_fat?: number | null
  activity_level?: ActivityLevel
}

export interface UpdateBodyMetricData {
  weight?: number
  height?: number | null
  body_fat?: number | null
  activity_level?: ActivityLevel
}

export interface BodyMetricQueryParams {
  start_date?: string
  end_date?: string
  page?: number
  per_page?: number
}

export interface BodyMetricLatestParams {
  as_of_date?: string
}
