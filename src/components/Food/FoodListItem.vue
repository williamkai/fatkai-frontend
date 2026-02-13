<script setup lang="ts">
import type { FoodItem } from '@/api/food-item'
import BaseListItem from '@/components/Base/BaseListItem.vue'
import ListActions from '@/components/Base/ListActions.vue'

// 修正：移除 "const props ="，直接呼叫 defineProps 即可
// 因為我們只在 template 使用 food，不需要在 script 裡操作 props 變數
defineProps<{ food: FoodItem }>()

const emit = defineEmits<{
  (e: 'edit', item: FoodItem): void
  (e: 'delete', id: number): void
}>()

// 計算熱量顯示顏色
const caloriesColor = (cal: number) => {
  if (cal > 500) return 'text-red-500'
  if (cal > 300) return 'text-orange-500'
  return 'text-green-500'
}
</script>

<template>
  <BaseListItem>
    <template #prefix>
      <div
        class="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-lg"
      >
        🍱
      </div>
    </template>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-12 sm:col-span-5">
        <div class="flex items-center gap-2">
          <h3 class="font-bold text-gray-900 dark:text-gray-100 truncate">
            {{ food.name }}
          </h3>
          <span
            v-if="food.brand"
            class="px-1.5 py-0.5 bg-gray-100 dark:bg-zinc-700 text-gray-500 text-[10px] rounded"
          >
            {{ food.brand }}
          </span>
        </div>
        <p class="text-xs text-gray-400 mt-0.5">
          {{ food.serving.amount }}{{ food.serving.unit }} / 份
        </p>
      </div>

      <div class="col-span-6 sm:col-span-3">
        <span class="font-bold text-sm" :class="caloriesColor(food.nutrition.calories)">
          {{ food.nutrition.calories }}
        </span>
        <span class="text-xs text-gray-400 ml-1">kcal</span>
      </div>

      <div class="col-span-6 sm:col-span-4 text-xs text-gray-500 dark:text-gray-400">
        <span class="mr-2">P: {{ food.nutrition.protein }}g</span>
        <span>F: {{ food.nutrition.fat_info.total }}g</span>
      </div>
    </div>

    <template #suffix>
      <ListActions @edit="emit('edit', food)" @delete="emit('delete', food.id)" />
    </template>
  </BaseListItem>
</template>
