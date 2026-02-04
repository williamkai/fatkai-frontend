<script setup lang="ts">
import { computed } from 'vue'
import type { ExerciseItem } from '@/api/exercise'
import { Lock } from '@element-plus/icons-vue'
import ListActions from '@/components/Base/ListActions.vue' // 引入新元件

const props = defineProps<{ exercise: ExerciseItem }>()
const emit = defineEmits<{
  (e: 'edit', item: ExerciseItem): void
  (e: 'delete', id: number): void
}>()

// 根據部位給一個簡單的顏色點
const partColorClass = computed(() => {
  const p = props.exercise.part || ''
  if (p.includes('胸')) return 'bg-red-400'
  if (p.includes('背')) return 'bg-blue-400'
  if (p.includes('腿')) return 'bg-green-400'
  return 'bg-orange-400'
})
</script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 border-b border-gray-100 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700/50 transition-colors duration-200"
  >
    <div class="flex items-center p-4 gap-4">
      <div class="shrink-0 relative">
        <div
          class="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-lg"
        >
          💪
        </div>
        <div
          :class="`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-zinc-800 ${partColorClass}`"
        ></div>
      </div>

      <div class="flex-1 min-w-0 grid grid-cols-12 gap-4 items-center">
        <div class="col-span-12 sm:col-span-5">
          <div class="flex items-center gap-2">
            <h3 class="font-bold text-gray-900 dark:text-gray-100 truncate">{{ exercise.name }}</h3>
            <el-icon v-if="!exercise.is_public" class="text-amber-500 text-xs"><Lock /></el-icon>
          </div>
          <p class="text-xs text-gray-400">{{ exercise.type || '未分類器材' }}</p>
        </div>

        <div class="col-span-6 sm:col-span-3">
          <span
            class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-gray-300"
          >
            {{ exercise.part || '全身' }}
          </span>
        </div>

        <div class="col-span-6 sm:col-span-4 text-xs text-gray-400 truncate">
          {{ exercise.description || '無描述' }}
        </div>
      </div>

      <ListActions @edit="emit('edit', exercise)" @delete="emit('delete', exercise.id)" />
    </div>
  </div>
</template>
