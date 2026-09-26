<script setup lang="ts">
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'

const props = defineProps<{
  mode: 'live' | 'manual' | 'edit'
  liveDuration: number
  manualDate: string
  totalSetCount: number
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit'): void
}>()
const formattedLiveDuration = computed(() => {
  const h = Math.floor(props.liveDuration / 3600)
    .toString()
    .padStart(2, '0')
  const m = Math.floor((props.liveDuration % 3600) / 60)
    .toString()
    .padStart(2, '0')
  const s = (props.liveDuration % 60).toString().padStart(2, '0')
  return `${h}:${m}:${s}`
})
</script>

<template>
  <div
    class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 p-4 flex justify-between items-center z-20 shadow-sm"
  >
    <button
      type="button"
      aria-label="關閉訓練編輯器"
      @click="emit('close')"
      class="p-2 -ml-2 text-gray-400 hover:text-gray-600"
    >
      <el-icon class="text-2xl"><i-ep-close /></el-icon>
    </button>

    <div class="flex flex-col items-center">
      <div class="text-[10px] text-gray-400 font-bold tracking-widest uppercase mb-0.5">
        {{ mode === 'edit' ? 'Editing' : mode === 'manual' ? 'Manual Log' : 'Live Workout' }}
      </div>

      <div
        v-if="mode === 'live'"
        class="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
      >
        <el-icon><i-ep-timer /></el-icon>
        {{ formattedLiveDuration }}
      </div>

      <div
        v-else
        class="text-lg font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1"
      >
        <el-icon><i-ep-calendar /></el-icon>
        {{ manualDate }}
      </div>

      <div class="text-[10px] font-bold text-gray-400 mt-0.5">
        {{ totalSetCount }}/{{ WORKOUT_SETS_MAX_PER_SESSION }} 組
      </div>
    </div>

    <button
      type="button"
      @click="emit('submit')"
      :disabled="isSubmitting"
      class="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/30 transition-all active:scale-95 disabled:opacity-50"
    >
      {{ mode === 'edit' ? '更新' : '完成' }}
    </button>
  </div>
</template>
