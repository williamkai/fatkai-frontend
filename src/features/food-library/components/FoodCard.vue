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
  (e: 'edit', food: FoodItem): void
  (e: 'delete', id: number): void
}>()

const authStore = useAuthStore()
const isPrivate = computed(() => !props.food.is_public)
const canDelete = computed(() => {
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.food.creator_id
  return myId != null && creatorId != null && creatorId === myId
})

const gradientClass = computed(() => {
  const colors = [
    'from-orange-400 to-pink-500',
    'from-blue-400 to-indigo-500',
    'from-emerald-400 to-teal-500',
    'from-purple-400 to-fuchsia-500',
  ]
  return colors[props.food.id % colors.length]
})

/**
 * 長條圖寬度：依「蛋白／碳水／脂肪貢獻的熱量」佔三者熱量總和的比例（P、C 各 4 kcal/g，F 9 kcal/g）。
 * 僅供 UI 呈現，與後端儲存無關；若三者皆為 0 則不顯示填充。
 */
const macroCalorieBarWidth = computed(() => {
  const p = Math.max(0, props.food.protein) * 4
  const c = Math.max(0, props.food.carbohydrates) * 4
  const f = Math.max(0, props.food.fat) * 9
  const total = p + c + f
  if (total <= 0) {
    return { protein: 0, carbs: 0, fat: 0 }
  }
  return {
    protein: (p / total) * 100,
    carbs: (c / total) * 100,
    fat: (f / total) * 100,
  }
})
</script>

<template>
  <BaseCard no-padding class="flex flex-col h-full group relative">
    <div :class="`h-20 bg-linear-to-r ${gradientClass} relative p-4 flex items-start gap-2`">
      <span
        v-if="food.brand"
        class="bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm truncate max-w-30"
      >
        {{ food.brand }}
      </span>

      <span
        v-if="isPrivate"
        class="bg-black/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
      >
        <el-icon><i-ep-lock /></el-icon>
      </span>
    </div>

    <div class="p-5 pt-8 flex-1 flex flex-col relative">
      <div
        class="absolute -top-6 left-5 w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-md flex items-center justify-center text-2xl border-2 border-white dark:border-zinc-700 z-10 overflow-hidden"
      >
        <img v-if="isIconImageUrl" :src="displayIcon" alt="" class="h-full w-full object-contain p-1" />
        <span v-else>{{ displayIcon }}</span>
      </div>

      <div class="mb-3">
        <FoodNameDisplay
          :name="food.name"
          tag-class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight"
        />
        <p class="text-xs text-gray-400 font-medium mt-1 truncate">
          一份：{{ food.serving_amount }}{{ food.serving_unit }}
        </p>
      </div>

      <div class="flex items-end gap-1 mb-4">
        <span class="text-3xl font-black text-gray-800 dark:text-white">
          {{ food.calories }}
        </span>
        <span class="text-xs text-gray-400 font-bold mb-1.5">kcal</span>
        <div class="flex-1 h-px bg-gray-100 dark:bg-zinc-700 mb-2 ml-2"></div>
      </div>

      <div class="space-y-2 mt-auto">
        <div>
          <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
            <span class="font-bold">Protein</span>
            <span class="font-bold text-gray-700 dark:text-gray-300">{{ food.protein }}g</span>
          </div>
          <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div
              class="h-full bg-red-400 rounded-full min-w-0 transition-[width] duration-300 ease-out"
              :style="{ width: `${macroCalorieBarWidth.protein}%` }"
            ></div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Carbs</span>
              <span class="font-bold text-gray-700 dark:text-gray-300"
                >{{ food.carbohydrates }}g</span
              >
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div
                class="h-full bg-blue-400 rounded-full min-w-0 transition-[width] duration-300 ease-out"
                :style="{ width: `${macroCalorieBarWidth.carbs}%` }"
              ></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Fat</span>
              <span class="font-bold text-gray-700 dark:text-gray-300">{{ food.fat }}g</span>
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div
                class="h-full bg-yellow-400 rounded-full min-w-0 transition-[width] duration-300 ease-out"
                :style="{ width: `${macroCalorieBarWidth.fat}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <BaseCardActions
      class="top-3 right-3"
      :show-delete="canDelete"
      @edit="emit('edit', food)"
      @delete="emit('delete', food.id)"
    />
  </BaseCard>
</template>
