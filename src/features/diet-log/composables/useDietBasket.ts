import type { ComputedRef, Ref } from 'vue'

import { DIET_LOG_BATCH_MAX_ITEMS } from '@/features/diet-log/constants'
import { encodeLocalYmdAndTimeToApiIsoUtc, formatTimeLocal } from '@/core/utils/date'
import { multiplyRoundHalfUp, roundHalfUp } from '@/core/utils/numeric'
import { previewLoggedCalories } from '@/features/diet-log/utils/nutrition'
import type { FoodItem } from '@/features/food-library/types'
import type { BasketItem, BasketNutrientTotals } from '../types'

export interface UseDietBasketReturn {
  basket: Ref<BasketItem[]>
  isBasketFull: ComputedRef<boolean>
  addToBasket: (food: FoodItem, date: string) => void
  removeFromBasket: (index: number) => void
  updateBasketServing: (index: number, servingCount: number) => void
  clearBasket: () => void
  basketTotalCalories: ComputedRef<number>
  basketTotals: ComputedRef<BasketNutrientTotals>
}

export function useDietBasket(): UseDietBasketReturn {
  const basket = ref<BasketItem[]>([])

  const isBasketFull = computed(() => basket.value.length >= DIET_LOG_BATCH_MAX_ITEMS)

  const addToBasket = (food: FoodItem, date: string) => {
    const exists = basket.value.find((item) => item.food_item_id === food.id)
    if (exists) {
      exists.serving_count += 1
      ElMessage.success({ message: '份數 +1', grouping: true, duration: 1000 })
      return
    }
    if (isBasketFull.value) {
      ElMessage.warning(`單次最多加入 ${DIET_LOG_BATCH_MAX_ITEMS} 種食物`)
      return
    }
    const timeStr = formatTimeLocal(new Date())
    basket.value.push({
      food_item_id: food.id,
      name: food.name,
      brand: food.brand ?? null,
      calories: food.calories,
      protein: food.protein,
      fat: food.fat,
      carbohydrates: food.carbohydrates,
      unit: food.serving_unit,
      image_url: food.image_url ?? null,
      serving_count: 1,
      record_at: encodeLocalYmdAndTimeToApiIsoUtc(date, timeStr),
      // 每個 basket 項目一個穩定 UUID：送出失敗重試、離線降級都沿用，後端才能冪等去重（L-087）
      client_uuid: crypto.randomUUID(),
    })
    if (navigator.vibrate) navigator.vibrate(50)
  }

  const removeFromBasket = (index: number) => {
    basket.value.splice(index, 1)
  }

  /** 由 composable 統一改動 basket 內部狀態，元件僅 emit，不直接改寫 prop 內部屬性 */
  const updateBasketServing = (index: number, servingCount: number) => {
    const item = basket.value[index]
    if (!item || !Number.isFinite(servingCount)) return
    item.serving_count = servingCount
  }

  const clearBasket = () => {
    basket.value = []
  }

  const basketTotalCalories = computed(() => {
    return basket.value.reduce(
      (sum, item) => sum + previewLoggedCalories(item.calories, item.serving_count),
      0,
    )
  })

  /** 三大營養素與熱量一樣先 round 份數 2 位，每項各 round 1 位後加總（對齊 logged_* 的四捨五入） */
  const basketTotals = computed<BasketNutrientTotals>(() => {
    const totals: BasketNutrientTotals = { calories: 0, protein: 0, fat: 0, carbohydrates: 0 }
    for (const item of basket.value) {
      const serving = roundHalfUp(item.serving_count, 2)
      totals.calories += previewLoggedCalories(item.calories, item.serving_count)
      totals.protein += multiplyRoundHalfUp(item.protein, serving, 1)
      totals.fat += multiplyRoundHalfUp(item.fat, serving, 1)
      totals.carbohydrates += multiplyRoundHalfUp(item.carbohydrates, serving, 1)
    }
    return {
      calories: roundHalfUp(totals.calories, 1),
      protein: roundHalfUp(totals.protein, 1),
      fat: roundHalfUp(totals.fat, 1),
      carbohydrates: roundHalfUp(totals.carbohydrates, 1),
    }
  })

  return {
    basket,
    isBasketFull,
    addToBasket,
    removeFromBasket,
    updateBasketServing,
    clearBasket,
    basketTotalCalories,
    basketTotals,
  }
}
