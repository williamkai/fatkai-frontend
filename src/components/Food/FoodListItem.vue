<script setup lang="ts">
import { computed } from 'vue'
import type { FoodItem } from '@/api/food-item'
import { Edit, Delete, Lock } from '@element-plus/icons-vue'

const props = defineProps<{ food: FoodItem }>()
const emit = defineEmits<{
  (e: 'edit', food: FoodItem): void
  (e: 'delete', id: number): void
}>()

const isPrivate = computed(() => !props.food.is_public)
</script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 border-b border-gray-100 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700/50 transition-colors duration-200"
  >
    <div v-if="isPrivate" class="absolute left-0 top-0 bottom-0 w-1 bg-amber-400/50"></div>

    <div class="grid grid-cols-12 gap-4 items-center p-4">
      <div class="col-span-12 sm:col-span-5 flex items-center gap-3 overflow-hidden">
        <div
          class="shrink-0 w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-lg"
        >
          🥗
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <h3 class="font-bold text-gray-900 dark:text-gray-100 truncate text-sm sm:text-base">
              {{ food.name }}
            </h3>
            <el-icon v-if="isPrivate" class="text-amber-500" :size="12"><Lock /></el-icon>
          </div>
          <p class="text-xs text-gray-400 truncate">
            {{ food.brand || '自有品牌' }} · {{ food.serving.amount }}{{ food.serving.unit }}
          </p>
        </div>
      </div>

      <div
        class="col-span-6 sm:col-span-2 flex flex-col justify-center pl-2 border-l border-gray-100 dark:border-zinc-700 sm:border-none"
      >
        <span class="text-xs text-gray-400">Calories</span>
        <div class="flex items-baseline gap-1">
          <span class="font-black text-lg text-indigo-600 dark:text-indigo-400">{{
            food.nutrition.calories
          }}</span>
          <span class="text-xs text-gray-400">kcal</span>
        </div>
      </div>

      <div class="hidden sm:flex col-span-3 gap-3 text-xs text-gray-500">
        <div class="flex items-center gap-1.5" title="蛋白質">
          <div class="w-1.5 h-1.5 rounded-full bg-red-400"></div>
          <span>{{ food.nutrition.protein }}g</span>
        </div>
        <div class="flex items-center gap-1.5" title="脂肪">
          <div class="w-1.5 h-1.5 rounded-full bg-yellow-400"></div>
          <span>{{ food.nutrition.fat_info.total }}g</span>
        </div>
        <div class="flex items-center gap-1.5" title="碳水">
          <div class="w-1.5 h-1.5 rounded-full bg-blue-400"></div>
          <span>{{ food.nutrition.carb_info.total }}g</span>
        </div>
      </div>

      <div
        class="col-span-6 sm:col-span-2 flex justify-end gap-1 opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <button
          @click="emit('edit', food)"
          class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-700 rounded-lg transition"
        >
          <el-icon :size="16"><Edit /></el-icon>
        </button>
        <button
          @click="emit('delete', food.id)"
          class="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-zinc-700 rounded-lg transition"
        >
          <el-icon :size="16"><Delete /></el-icon>
        </button>
      </div>
    </div>
  </div>
</template>
