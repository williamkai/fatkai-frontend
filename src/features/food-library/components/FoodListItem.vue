<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import type { FoodItem } from '../types'

const props = withDefaults(
  defineProps<{
    food: FoodItem
    /** emoji 或圖片 URL（http(s)、/ 開頭 public、副檔名） */
    icon?: string
  }>(),
  {
    icon: '/images/library/healthy-food.png',
  },
)

const isIconImageUrl = computed(() => isIconImageUrlString(props.icon))

const emit = defineEmits<{
  (e: 'edit', item: FoodItem): void
  (e: 'delete', id: number): void
}>()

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
        class="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-lg overflow-hidden shrink-0"
      >
        <img v-if="isIconImageUrl" :src="icon" alt="" class="h-full w-full object-contain p-0.5" />
        <span v-else>{{ icon }}</span>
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
          {{ food.serving_amount }}{{ food.serving_unit }} / 份
        </p>
      </div>

      <div class="col-span-6 sm:col-span-3">
        <span class="font-bold text-sm" :class="caloriesColor(food.calories)">
          {{ food.calories }}
        </span>
        <span class="text-xs text-gray-400 ml-1">kcal</span>
      </div>

      <div
        class="col-span-6 sm:col-span-4 text-xs text-gray-500 dark:text-gray-400 flex flex-wrap gap-x-2 gap-y-0.5"
      >
        <span>P: {{ food.protein }}g</span>
        <span>C: {{ food.carbohydrates }}g</span>
        <span>F: {{ food.fat }}g</span>
      </div>
    </div>

    <template #suffix>
      <BaseListActions @edit="emit('edit', food)" @delete="emit('delete', food.id)" />
    </template>
  </BaseListItem>
</template>
