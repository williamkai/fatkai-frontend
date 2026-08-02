<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'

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

const displayIcon = computed(() => {
  return props.food.image_url ? resolveApiUrl(props.food.image_url) : props.icon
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
        class="w-12 h-12 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-lg overflow-hidden shrink-0"
      >
        <el-image
          v-if="isIconImageUrl"
          :src="displayIcon"
          :preview-src-list="[displayIcon]"
          preview-teleported
          fit="cover"
          alt=""
          class="h-full w-full"
        />
        <span v-else>{{ displayIcon }}</span>
      </div>
    </template>

    <div class="flex items-center gap-4">
      <div class="flex-1 min-w-0">
        <FoodNameBrandStack :name="food.name" :brand="food.brand" name-min-height-class="min-h-9" />
        <p class="text-xs text-gray-400 mt-0.5">
          {{ food.serving_amount }}{{ food.serving_unit }} / 份
        </p>
      </div>

      <div class="shrink-0 text-right">
        <p class="font-bold text-sm" :class="caloriesColor(food.calories)">
          {{ food.calories }}
          <span class="text-xs text-gray-400 font-normal ml-0.5">kcal</span>
        </p>
        <p
          class="text-xs text-gray-500 dark:text-gray-400 flex justify-end gap-2 tabular-nums mt-0.5"
        >
          <span>P {{ food.protein }}g</span>
          <span>C {{ food.carbohydrates }}g</span>
          <span>F {{ food.fat }}g</span>
        </p>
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
