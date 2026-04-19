import { encodeLocalYmdAndTimeToApiIsoUtc, formatTimeLocal } from '@/core/utils/date'
import type { FoodItem } from '@/features/food-library/types'
import type { BasketItem, MealType } from '../types'

export function useDietBasket() {
  const basket = ref<BasketItem[]>([])

  const addToBasket = (food: FoodItem, mealType: MealType, date: string) => {
    const exists = basket.value.find((item) => item.food_item_id === food.id)
    if (exists) {
      exists.serving_count += 1
      ElMessage.success({ message: '份數 +1', grouping: true, duration: 1000 })
      return
    }
    const timeStr = formatTimeLocal(new Date())
    basket.value.push({
      food_item_id: food.id,
      name: food.name,
      calories: food.calories,
      unit: food.serving_unit,
      serving_count: 1,
      meal_type: mealType,
      record_at: encodeLocalYmdAndTimeToApiIsoUtc(date, timeStr),
    })
    if (navigator.vibrate) navigator.vibrate(50)
  }

  const removeFromBasket = (index: number) => {
    basket.value.splice(index, 1)
  }

  const clearBasket = () => {
    basket.value = []
  }

  const basketTotalCalories = computed(() => {
    return basket.value.reduce((sum, item) => sum + item.calories * item.serving_count, 0)
  })

  return { basket, addToBasket, removeFromBasket, clearBasket, basketTotalCalories }
}
