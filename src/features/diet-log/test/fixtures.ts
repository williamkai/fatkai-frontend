import type { FoodItem } from '@/features/food-library/types'
import type {
  BasketItem,
  DailyDietDashboard,
  DietLogItem,
  MealGroupSummary,
  NutritionTargetComparison,
} from '../types'

export function createDietLogItem(overrides: Partial<DietLogItem> = {}): DietLogItem {
  return {
    client_uuid: 'diet-log-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    display_title: '雞胸肉',
    food_item_id: 10,
    id: 1,
    logged_calories: 180,
    logged_carbs: 2,
    logged_fat: 4,
    logged_protein: 32,
    logged_sodium: 250,
    meal_type: 'breakfast',
    meal_type_label: '早餐',
    record_at: '2026-07-25T00:30:00Z',
    serving_count: 1.5,
    snapshot_brand: '測試品牌',
    snapshot_food_name: '雞胸肉',
    snapshot_unit: '份',
    ...overrides,
  }
}

export function createNutritionTarget(
  overrides: Partial<NutritionTargetComparison> = {},
): NutritionTargetComparison {
  return {
    calories: { consumed: 600, is_excess: false, remaining: 1400, target: 2000 },
    carbs: { consumed: 70, is_excess: false, remaining: 180, target: 250 },
    fat: { consumed: 20, is_excess: false, remaining: 40, target: 60 },
    protein: { consumed: 50, is_excess: false, remaining: 70, target: 120 },
    ...overrides,
  }
}

export function createMealGroup(overrides: Partial<MealGroupSummary> = {}): MealGroupSummary {
  return {
    logs: [createDietLogItem()],
    meal_type: 'breakfast',
    meal_type_label: '早餐',
    total_calories: 180,
    ...overrides,
  }
}

export function createDietDashboard(
  overrides: Partial<DailyDietDashboard> = {},
): DailyDietDashboard {
  return {
    macro_ratio: {
      carbs_calories: 280,
      carbs_ratio: 46.7,
      fat_calories: 180,
      fat_ratio: 30,
      protein_calories: 140,
      protein_ratio: 23.3,
    },
    meal_groups: [createMealGroup()],
    nutrition_target_comparison: createNutritionTarget(),
    target_date: '2026-07-25',
    ...overrides,
  }
}

export function createDietFood(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    client_uuid: 'diet-food-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    brand: '測試品牌',
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    calories: 120,
    carbohydrates: 3,
    creator_id: null,
    description: null,
    display_title: '測試品牌 雞胸肉',
    fat: 2,
    fiber: null,
    id: 10,
    image_url: null,
    is_public: true,
    name: '雞胸肉',
    parent_id: null,
    protein: 22,
    saturated_fat: null,
    serving_amount: 100,
    serving_unit: 'g',
    sodium: null,
    sugar: null,
    total_servings: 1,
    trans_fat: null,
    ...overrides,
  }
}

export function createBasketItem(overrides: Partial<BasketItem> = {}): BasketItem {
  return {
    brand: '測試品牌',
    calories: 120,
    protein: 20,
    fat: 2,
    carbohydrates: 3,
    food_item_id: 10,
    name: '雞胸肉',
    record_at: '2026-07-25T04:00:00Z',
    serving_count: 1.5,
    unit: 'g',
    ...overrides,
  }
}
