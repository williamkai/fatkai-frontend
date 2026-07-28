<script setup lang="ts">
import { formatWorkoutDurationLine } from '../composables/workoutDuration'
import { formatWorkoutSetLine, groupSetsByExercise } from '../composables/workoutSetDisplay'
import type { WorkoutLogItem } from '../types'

const props = defineProps<{
  date: string
  logs: WorkoutLogItem[]
}>()

const emit = defineEmits<{
  (e: 'edit', log: WorkoutLogItem): void
  (e: 'delete', id: number): void
  (e: 'add', date: string): void
}>()

const expandedLogId = ref<number | null>(null)

watch(
  () => props.date,
  () => {
    expandedLogId.value = null
  },
)

const toggleExpand = (logId: number): void => {
  expandedLogId.value = expandedLogId.value === logId ? null : logId
}

const isExpanded = (logId: number): boolean => expandedLogId.value === logId

const formatVolume = (volume: number | null): string | null => {
  if (volume == null || Number.isNaN(volume)) return null
  return `${Math.round(volume)} kg`
}

const getExerciseCount = (log: WorkoutLogItem): number => {
  return groupSetsByExercise(log.sets).length
}
</script>

<template>
  <div class="mt-3 pt-3 border-t border-gray-100 dark:border-zinc-700 min-h-14">
    <div class="flex items-center justify-between mb-3">
      <h4 class="font-bold text-sm text-gray-800 dark:text-zinc-200 tabular-nums">
        {{ date }} 訓練詳情
      </h4>
      <button
        type="button"
        class="text-xs font-bold text-indigo-600 hover:underline"
        @click="emit('add', date)"
      >
        + 新增紀錄
      </button>
    </div>

    <p v-if="logs.length === 0" class="text-center text-gray-400 dark:text-zinc-500 text-sm py-4">
      這天沒有訓練紀錄
    </p>

    <div v-else class="space-y-2">
      <div
        v-for="log in logs"
        :key="log.id"
        class="rounded-2xl border border-gray-100 dark:border-zinc-700/60 bg-gray-50/80 dark:bg-zinc-800/40 overflow-hidden"
      >
        <div class="flex items-start gap-2 p-3">
          <button
            type="button"
            class="flex-1 min-w-0 text-left"
            :aria-label="`${isExpanded(log.id) ? '收合' : '展開'} ${log.title || '未命名訓練'} 詳情`"
            :aria-expanded="isExpanded(log.id)"
            :aria-controls="`workout-log-detail-${log.id}`"
            @click="toggleExpand(log.id)"
          >
            <div class="flex items-center gap-1.5">
              <el-icon
                class="shrink-0 text-gray-400 transition-transform duration-200"
                :class="{ 'rotate-180': isExpanded(log.id) }"
              >
                <i-ep-arrow-down />
              </el-icon>
              <span class="font-bold text-sm text-gray-800 dark:text-zinc-200 truncate">
                {{ log.title || '未命名訓練' }}
              </span>
            </div>
            <p class="mt-1 text-xs text-gray-400 dark:text-zinc-500 tabular-nums pl-5">
              {{ formatWorkoutDurationLine(log) }}
              <span v-if="log.sets.length"
                >· {{ getExerciseCount(log) }} 動作 · {{ log.sets.length }} 組</span
              >
              <span v-if="formatVolume(log.total_volume)">
                · 容量 {{ formatVolume(log.total_volume) }}
              </span>
            </p>
          </button>

          <div class="flex shrink-0 gap-1">
            <button
              type="button"
              :aria-label="`編輯 ${log.title || '未命名訓練'}`"
              class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition"
              title="編輯"
              @click="emit('edit', log)"
            >
              <el-icon><i-ep-edit-pen /></el-icon>
            </button>
            <button
              type="button"
              :aria-label="`刪除 ${log.title || '未命名訓練'}`"
              class="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition"
              title="刪除"
              @click="emit('delete', log.id)"
            >
              <el-icon><i-ep-delete /></el-icon>
            </button>
          </div>
        </div>

        <div
          v-if="isExpanded(log.id)"
          :id="`workout-log-detail-${log.id}`"
          class="px-3 pb-3 pt-0 border-t border-gray-100 dark:border-zinc-700/60"
        >
          <p v-if="log.note" class="mt-2 text-xs text-gray-500 dark:text-zinc-400 italic">
            {{ log.note }}
          </p>

          <div v-if="log.sets.length === 0" class="mt-2 text-xs text-gray-400">尚無組數紀錄</div>

          <div v-else class="mt-2 space-y-3">
            <div v-for="group in groupSetsByExercise(log.sets)" :key="group.exerciseId">
              <p class="text-xs font-bold text-gray-700 dark:text-zinc-300">
                {{ group.name }}
                <span v-if="group.part" class="font-normal text-gray-400">· {{ group.part }}</span>
              </p>
              <div class="mt-1 flex flex-wrap gap-1.5">
                <span
                  v-for="set in group.sets"
                  :key="set.id"
                  class="rounded-lg bg-indigo-50 dark:bg-indigo-950/40 px-2 py-1 text-xs text-gray-700 dark:text-zinc-300 tabular-nums"
                >
                  {{ formatWorkoutSetLine(set) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
