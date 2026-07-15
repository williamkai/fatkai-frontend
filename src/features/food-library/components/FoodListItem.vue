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

const apiBase = import.meta.env.VITE_API_BASE_URL || ''
const displayIcon = computed(() => {
  if (props.food.image_url) {
    if (
      props.food.image_url.startsWith('http://') ||
      props.food.image_url.startsWith('https://') ||
      props.food.image_url.startsWith('data:')
    ) {
      return props.food.image_url
    }
    return `${apiBase}${props.food.image_url}`
  }
  return props.icon
})
const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))

const emit = defineEmits<{
  (e: 'edit', item: FoodItem): void
  (e: 'delete', id: number): void
}>()

const authStore = useAuthStore()
const canDelete = computed(() => {
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.food.creator_id
  return myId != null && creatorId != null && creatorId === myId
})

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
        <img v-if="isIconImageUrl" :src="displayIcon" alt="" class="h-full w-full object-contain p-0.5" />
        <span v-else>{{ displayIcon }}</span>
      </div>
    </template>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-12 sm:col-span-5">
        <FoodNameBrandStack :name="food.name" :brand="food.brand" />
        <p class="text-xs text-gray-400 mt-0.5">
          {{ food.serving_amount }}{{ food.serving_unit }} / 份
        </p>
      </div>

      <div class="col-span-12 sm:col-span-3">
        <span class="font-bold text-sm" :class="caloriesColor(food.calories)">
          {{ food.calories }}
        </span>
        <span class="text-xs text-gray-400 ml-1">kcal</span>
      </div>

      <div
        class="col-span-12 sm:col-span-4 text-xs text-gray-500 dark:text-gray-400 flex flex-wrap gap-x-2 gap-y-0.5"
      >
        <span>P: {{ food.protein }}g</span>
        <span>C: {{ food.carbohydrates }}g</span>
        <span>F: {{ food.fat }}g</span>
      </div>
    </div>

    <template #suffix>
      <BaseListActions
        :show-delete="canDelete"
        @edit="emit('edit', food)"
        @delete="emit('delete', food.id)"
      />
    </template>
  </BaseListItem>
</template>
