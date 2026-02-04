<script setup lang="ts">
import { computed } from 'vue'
import type { FoodItem } from '@/api/food-item'
import { Lock } from '@element-plus/icons-vue'
import CardActions from '@/components/Base/CardActions.vue'

const props = defineProps<{ food: FoodItem }>()
const emit = defineEmits<{
  (e: 'edit', food: FoodItem): void
  (e: 'delete', id: number): void
}>()

const isPrivate = computed(() => !props.food.is_public)

const gradientClass = computed(() => {
  const colors = [
    'from-orange-400 to-pink-500',
    'from-blue-400 to-indigo-500',
    'from-emerald-400 to-teal-500',
    'from-purple-400 to-fuchsia-500',
  ]
  return colors[props.food.id % colors.length]
})
</script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
  >
    <div :class="`h-20 bg-gradient-to-r ${gradientClass} relative p-4 flex items-start gap-2`">
      <span
        v-if="food.brand"
        class="bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm truncate max-w-[120px]"
      >
        {{ food.brand }}
      </span>

      <span
        v-if="isPrivate"
        class="bg-black/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
      >
        <el-icon><Lock /></el-icon>
      </span>
    </div>

    <div class="p-5 pt-8 flex-1 flex flex-col relative">
      <div
        class="absolute -top-6 left-5 w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-md flex items-center justify-center text-2xl border-2 border-white dark:border-zinc-700 z-10"
      >
        🥗
      </div>

      <div class="mb-3">
        <h3 class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight truncate">
          {{ food.name }}
        </h3>
        <p class="text-xs text-gray-400 font-medium mt-1 truncate">
          一份：{{ food.serving.amount }}{{ food.serving.unit }}
        </p>
      </div>

      <div class="flex items-end gap-1 mb-4">
        <span class="text-3xl font-black text-gray-800 dark:text-white">
          {{ food.nutrition.calories }}
        </span>
        <span class="text-xs text-gray-400 font-bold mb-1.5">kcal</span>
        <div class="flex-1 h-px bg-gray-100 dark:bg-zinc-700 mb-2 ml-2"></div>
      </div>

      <div class="space-y-2 mt-auto">
        <div>
          <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
            <span class="font-bold">Protein</span>
            <span class="font-bold text-gray-700 dark:text-gray-300"
              >{{ food.nutrition.protein }}g</span
            >
          </div>
          <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div class="h-full bg-red-400 rounded-full w-3/4"></div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Carbs</span>
              <span class="font-bold text-gray-700 dark:text-gray-300"
                >{{ food.nutrition.carb_info.total }}g</span
              >
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div class="h-full bg-blue-400 rounded-full w-1/2"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-[10px] text-gray-500 mb-0.5">
              <span>Fat</span>
              <span class="font-bold text-gray-700 dark:text-gray-300"
                >{{ food.nutrition.fat_info.total }}g</span
              >
            </div>
            <div class="h-1.5 w-full bg-gray-100 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div class="h-full bg-yellow-400 rounded-full w-1/3"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <CardActions
      class="top-3 right-3"
      @edit="emit('edit', food)"
      @delete="emit('delete', food.id)"
    />
  </div>
</template>
