import { ActivityLevel } from '@/core/types'
import type { BodyMetricItem } from '../types'

export function createBodyMetric(overrides: Partial<BodyMetricItem> = {}): BodyMetricItem {
  return {
    activity_level: ActivityLevel.MODERATE,
    bmr: 1500,
    body_fat: 20,
    calorie_offset: -300,
    goal_type: 'cut',
    height: 170,
    id: 1,
    record_date: '2026-07-25',
    target_calories: 1900,
    tdee: 2200,
    weight: 70,
    ...overrides,
  }
}
