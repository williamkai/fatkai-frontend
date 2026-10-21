import type { FoodRecommendationResult, RecommendationFoodCard, RecommendationPool } from '../types'

export function makeCard(
  foodId: number,
  overrides: Partial<RecommendationFoodCard> = {},
): RecommendationFoodCard {
  return {
    food_id: foodId,
    name: `測試食物 ${foodId}`,
    image_url: null,
    category_id: 1,
    category_name: '主食',
    source_label: '全家',
    allergens: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 2,
    quantity: 1,
    serving_nutrition: { calories: 150, protein: 7.5, fat: 4, carbohydrates: 20 },
    package_nutrition: { calories: 300, protein: 15, fat: 8, carbohydrates: 40 },
    ...overrides,
  }
}

export function makePool(templateIndex: number, slotIndex: number): RecommendationPool {
  return {
    template_index: templateIndex,
    slot_index: slotIndex,
    items: [makeCard(templateIndex * 10 + slotIndex)],
  }
}

export function makeResult(
  overrides: Partial<FoodRecommendationResult> = {},
): FoodRecommendationResult {
  return {
    seed: 1,
    bundles: [
      {
        template_index: 0,
        items: [makeCard(1)],
        totals: { calories: 300, protein: 15, fat: 8, carbohydrates: 40 },
      },
    ],
    pools: [makePool(0, 0), makePool(1, 0), makePool(1, 1)],
    warnings: ['目前為固定範例資料'],
    ...overrides,
  }
}
