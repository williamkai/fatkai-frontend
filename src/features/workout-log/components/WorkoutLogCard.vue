<script setup lang="ts">
import type { WorkoutLogItem } from '../types'
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import {
  getWorkoutExerciseIcon,
  groupSetsByExercise,
  type WorkoutExerciseGroup,
} from '../composables/workoutSetDisplay'

const props = withDefaults(
  defineProps<{
    log: WorkoutLogItem
    /** 匯入歷史等唯讀情境可關閉刪除鍵，避免渲染出無作用的按鈕 */
    showDelete?: boolean
  }>(),
  {
    showDelete: true,
  },
)

const exercises = computed<WorkoutExerciseGroup[]>(() => groupSetsByExercise(props.log.sets))

const emit = defineEmits<{
  (e: 'click'): void

  (e: 'delete'): void
}>()
</script>

<template>
  <div
    role="button"
    tabindex="0"
    :aria-label="`開啟 ${log.title || '未命名訓練'}`"
    @click="emit('click')"
    @keydown.enter.prevent="emit('click')"
    @keydown.space.prevent="emit('click')"
    class="bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-900 transition-all cursor-pointer group/card relative overflow-hidden"
  >
    <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500"></div>

    <div class="pl-2">
      <h4 class="font-bold text-gray-800 dark:text-white truncate text-sm">
        {{ log.title || '未命名訓練' }}
      </h4>

      <div class="mt-1 flex justify-between items-end">
        <div class="text-xs text-gray-400">
          <p>{{ exercises.length }} 動作 · {{ log.sets.length }} 組</p>
        </div>

        <button
          v-if="showDelete"
          type="button"
          :aria-label="`刪除 ${log.title || '未命名訓練'}`"
          @click.stop="emit('delete')"
          @keydown.stop
          class="text-gray-300 hover:text-red-500 p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all opacity-100 translate-y-0 md:opacity-0 md:group-hover/card:opacity-100 md:translate-y-2 md:group-hover/card:translate-y-0"
        >
          <el-icon><i-ep-delete /></el-icon>
        </button>
      </div>

      <div v-if="exercises.length" class="mt-2 flex flex-wrap gap-1.5">
        <div
          v-for="exercise in exercises.slice(0, 3)"
          :key="exercise.exerciseId"
          class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-indigo-50 text-lg dark:bg-indigo-950/40"
        >
          <el-image
            v-if="isIconImageUrlString(getWorkoutExerciseIcon(exercise))"
            :src="getWorkoutExerciseIcon(exercise)"
            loading="lazy"
            decoding="async"
            fit="contain"
            alt=""
            class="h-full w-full p-0.5"
          >
            <template #placeholder
              ><span class="block h-full w-full animate-pulse bg-indigo-100 dark:bg-indigo-900/40"
            /></template>
            <template #error
              ><span class="flex h-full w-full items-center justify-center">💪</span></template
            >
          </el-image>
          <span v-else>{{ getWorkoutExerciseIcon(exercise) }}</span>
        </div>
        <span
          v-if="exercises.length > 3"
          class="flex h-8 items-center text-[10px] font-bold text-gray-400"
          >+{{ exercises.length - 3 }}</span
        >
      </div>
    </div>
  </div>
</template>
