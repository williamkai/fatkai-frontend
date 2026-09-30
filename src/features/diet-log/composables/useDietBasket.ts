import type { ComputedRef, Ref } from 'vue'

import { DIET_LOG_BATCH_MAX_ITEMS } from '@/features/diet-log/constants'
import { encodeLocalYmdAndTimeToApiIsoUtc, formatTimeLocal } from '@/core/utils/date'
import { previewLoggedCalories } from '@/features/diet-log/utils/nutrition'
import type { FoodItem } from '@/features/food-library/types'
import type { BasketItem } from '../types'

export interface UseDietBasketReturn {
  basket: Ref<BasketItem[]>
  isBasketFull: ComputedRef<boolean>
  addToBasket: (food: FoodItem, date: string) => void
  removeFromBasket: (index: number) => void
  updateBasketServing: (index: number, servingCount: number) => void
  clearBasket: () => void
  basketTotalCalories: ComputedRef<number>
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

  return {
    basket,
    isBasketFull,
    addToBasket,
    removeFromBasket,
    updateBasketServing,
    clearBasket,
    basketTotalCalories,
  }
}
