<script setup lang="ts">
import { Delete } from '@element-plus/icons-vue' // 假設我們想多一個編輯 icon

import type { WorkoutLogItem } from '@/api/workout-log'

defineProps<{
  log: WorkoutLogItem
}>()

const emit = defineEmits<{
  (e: 'click'): void

  (e: 'delete'): void
}>()
</script>

<template>
  <div
    @click="emit('click')"
    class="bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-900 transition-all cursor-pointer group/card relative overflow-hidden"
  >
    <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500"></div>

    <div class="pl-2">
      <h4 class="font-bold text-gray-800 dark:text-white truncate text-sm">
        {{ log.title }}
      </h4>

      <div class="mt-1 flex justify-between items-end">
        <div class="text-xs text-gray-400">
          <p>{{ log.sets.length }} Sets</p>
        </div>

        <button
          @click.stop="emit('delete')"
          class="text-gray-300 hover:text-red-500 p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all opacity-100 translate-y-0 md:opacity-0 md:group-hover/card:opacity-100 md:translate-y-2 md:group-hover/card:translate-y-0"
        >
          <el-icon><Delete /></el-icon>
        </button>
      </div>
    </div>
  </div>
</template>
