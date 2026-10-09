import type { ApiResponse, PaginatedData } from '@/core/types'
import type { CreateFoodData, FoodItem } from '../types'

export function createFood(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: 1,
    client_uuid: 'food-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    display_title: '雞胸肉',
    name: '雞胸肉',
    brand: null,
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    description: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 1,
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: null,
    is_public: false,
    creator_id: 1,
    parent_id: null,
    ...overrides,
  }
}

export function createFoodData(overrides: Partial<CreateFoodData> = {}): CreateFoodData {
  return {
    name: '雞胸肉',
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    ...overrides,
  }
}

export function createFoodListResponse(items: FoodItem[]): ApiResponse<PaginatedData<FoodItem>> {
  return {
    result: true,
    data: {
      items,
      total: items.length,
      page: 1,
      per_page: 12,
      total_pages: 1,
    },
  }
}
