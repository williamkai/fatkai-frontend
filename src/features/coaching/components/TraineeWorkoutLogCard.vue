<script setup lang="ts">
import type { TraineeWorkoutSession } from '../types'
import {
  groupTraineeExercises,
  type TraineeExerciseGroup,
} from '../utils/traineeWorkoutPresentation'

const props = withDefaults(defineProps<{ log: TraineeWorkoutSession; compact?: boolean }>(), {
  compact: false,
})
const emit = defineEmits<{ (e: 'open', log: TraineeWorkoutSession): void }>()
const exercises = computed<TraineeExerciseGroup[]>(() => groupTraineeExercises(props.log.sets))
</script>

<template>
  <button
    type="button"
    data-test="student-log"
    :aria-label="`查看 ${log.title || '未命名訓練'} 的訓練詳情`"
    class="group relative w-full min-w-0 overflow-hidden rounded-2xl border border-gray-100 bg-white p-3 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
    @click="emit('open', log)"
  >
    <div class="absolute inset-y-0 left-0 w-1 bg-indigo-500" />
    <div class="space-y-3 pl-2">
      <div class="flex items-start justify-between gap-2">
        <h4 class="min-w-0 break-words text-sm font-bold text-gray-800 dark:text-white">
          {{ log.title || '未命名訓練' }}
        </h4>
        <el-icon v-if="!compact" class="shrink-0 text-gray-400 group-hover:text-indigo-500"
          ><i-ep-arrow-right
        /></el-icon>
      </div>
      <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
        <span>{{ exercises.length }} 動作 · {{ log.sets.length }} 組</span>
        <span v-if="!compact">{{ log.total_volume }} kg</span>
        <span v-if="!compact && log.duration_minutes !== null"
          >{{ log.duration_minutes }} 分鐘</span
        >
      </div>
      <div v-if="exercises.length" class="flex min-w-0 items-center gap-2">
        <div class="flex shrink-0 -space-x-2">
          <div
            v-for="exercise in exercises.slice(0, compact ? 2 : 3)"
            :key="exercise.key"
            class="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-indigo-50 dark:border-zinc-800 dark:bg-indigo-950"
          >
            <el-image
              v-if="exercise.isImage"
              :src="exercise.image"
              loading="lazy"
              decoding="async"
              fit="contain"
              alt=""
              class="h-full w-full"
            >
              <template #placeholder
                ><span
                  class="block h-full w-full animate-pulse bg-indigo-100 dark:bg-indigo-900/40"
              /></template>
              <template #error
                ><span class="flex h-full w-full items-center justify-center text-lg"
                  >💪</span
                ></template
              >
            </el-image>
            <span v-else>{{ exercise.image }}</span>
          </div>
        </div>
        <p v-if="!compact" class="min-w-0 truncate text-xs text-gray-500 dark:text-gray-400">
          {{ exercises.map((exercise) => exercise.name).join('、') }}
        </p>
      </div>
      <p v-if="log.note && !compact" class="truncate text-xs text-gray-400">{{ log.note }}</p>
    </div>
  </button>
</template>
