<script setup lang="ts">
import { computed } from 'vue'
import type { FoodItem } from '@/api/food-item'
import { Edit, Delete, Lock } from '@element-plus/icons-vue'

const props = defineProps<{
  food: FoodItem
}>()

const emit = defineEmits<{
  (e: 'edit', food: FoodItem): void
  (e: 'delete', id: number): void
}>()

const isPrivate = computed(() => !props.food.is_public)

// 隨機分配一個漸層色，讓畫面不會太單調 (這裡簡單用 id 來決定顏色)
const gradientClass = computed(() => {
  const colors = [
    'from-orange-400 to-pink-500',
    'from-blue-400 to-indigo-500',
    'from-emerald-400 to-teal-500',
    'from-purple-400 to-fuchsia-500',
  ]
  // 用 id 取餘數來決定用哪個顏色，保證同一個食物顏色固定
  return colors[props.food.id % colors.length]
})
</script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
  >
    <div :class="`h-24 bg-gradient-to-r ${gradientClass} relative`">
      <div
        class="absolute -bottom-6 left-5 w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-md flex items-center justify-center text-2xl border-2 border-white dark:border-zinc-700 z-10"
      >
        🥗
      </div>

      <div v-if="isPrivate" class="absolute top-2 right-2">
        <span
          class="bg-black/30 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1"
        >
          <el-icon><Lock /></el-icon> Private
        </span>
      </div>
    </div>

    <div class="pt-8 px-5 pb-5 flex-1 flex flex-col">
      <div class="mb-3">
        <h3 class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight truncate">
          {{ food.name }}
        </h3>
        <p class="text-xs text-gray-400 font-medium mt-1 truncate">
          {{ food.brand || '自有品牌' }}
        </p>
      </div>

      <div class="flex items-end gap-1 mb-4">
        <span class="text-3xl font-black text-gray-800 dark:text-white">{{
          food.nutrition.calories
        }}</span>
        <span class="text-xs text-gray-400 font-bold mb-1.5">kcal</span>
        <div class="flex-1 h-px bg-gray-100 dark:bg-zinc-700 mb-2 ml-2"></div>
        <span class="text-xs text-gray-400 mb-1.5"
          >{{ food.serving.amount }}{{ food.serving.unit }}</span
        >
      </div>

      <div class="space-y-2 mt-auto">
        <div>
          <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
            <span>Protein</span>
            <span class="font-bold">{{ food.nutrition.protein }}g</span>
          </div>
          <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div class="h-full bg-red-400 rounded-full w-3/4"></div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Carbs</span>
              <span class="font-bold">{{ food.nutrition.carb_info.total }}g</span>
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full">
              <div class="h-full bg-blue-400 rounded-full w-1/2"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Fat</span>
              <span class="font-bold">{{ food.nutrition.fat_info.total }}g</span>
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full">
              <div class="h-full bg-yellow-400 rounded-full w-1/3"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      class="absolute top-24 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0"
    >
      <button
        @click.stop="emit('edit', food)"
        class="bg-white dark:bg-zinc-700 text-indigo-600 p-2 rounded-full shadow-md hover:bg-indigo-50 border border-gray-100 dark:border-zinc-600"
      >
        <el-icon><Edit /></el-icon>
      </button>
      <button
        @click.stop="emit('delete', food.id)"
        class="bg-white dark:bg-zinc-700 text-red-500 p-2 rounded-full shadow-md hover:bg-red-50 border border-gray-100 dark:border-zinc-600"
      >
        <el-icon><Delete /></el-icon>
      </button>
    </div>
  </div>
</template>
