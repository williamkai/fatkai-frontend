import { ref, computed } from 'vue'
import type { BasketItem } from '@/api/diet-log'
import type { FoodItem } from '@/api/food-item'
import { ElMessage } from 'element-plus'
import { formatTimeLocal } from '@/utils/date' // 引入工具

export function useDietBasket() {
  const basket = ref<BasketItem[]>([])

  const addToBasket = (food: FoodItem, mealType: number, date: string) => {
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
      calories: food.nutrition.calories,
      unit: food.serving.unit,
      serving_count: 1,
      meal_type: mealType,
      record_at: `${date}T${timeStr}:00`,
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
