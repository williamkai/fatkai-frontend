<script setup lang="ts">
import { WORKOUT_INPUT } from '@/core/constants'
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import { resolveExercisePartIcon } from '@/features/exercise-library/constants/exercisePartIcons'
import type { SessionExerciseItem, SessionSet } from '../types'

const props = defineProps<{
  exercise: SessionExerciseItem
  index: number
  disableAddSet?: boolean
}>()

/** 優先顯示動作本身上傳的圖片，同 ExerciseCard.vue／ExerciseSelectorDrawer.vue 的慣例；沒有才退回部位圖示 */
const displayIcon = computed(() =>
  props.exercise.image_url
    ? resolveApiUrl(props.exercise.image_url)
    : resolveExercisePartIcon(props.exercise.part),
)
const isDisplayImageUrl = computed(() => isIconImageUrlString(displayIcon.value))

const emit = defineEmits<{
  (e: 'remove-exercise'): void
  (e: 'start-rest', set: SessionSet): void
  (e: 'add-set'): void
  (e: 'remove-set', idx: number): void
}>()

const handleAddSet = (): void => {
  emit('add-set')
}

const handleRemoveSet = (setIndex: number): void => {
  emit('remove-set', setIndex)
}

const triggerRest = (set: SessionSet): void => {
  emit('start-rest', set)
}
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-sm transition-colors"
  >
    <div
      class="p-3 bg-gray-50 dark:bg-zinc-800/50 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center"
    >
      <div class="flex items-center gap-2 min-w-0">
        <div
          class="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-sm overflow-hidden shrink-0"
        >
          <img
            v-if="isDisplayImageUrl"
            :src="displayIcon"
            alt=""
            class="h-full w-full object-contain p-0.5"
          />
          <span v-else>{{ displayIcon }}</span>
        </div>
        <span class="text-base sm:text-lg font-bold text-gray-800 dark:text-white truncate">{{
          exercise.name
        }}</span>
        <span
          class="text-[10px] px-1.5 py-0.5 bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded font-bold shrink-0"
        >
          {{ exercise.part }}
        </span>
      </div>
      <button
        type="button"
        :aria-label="`移除動作 ${exercise.name || '未命名動作'}`"
        @click="emit('remove-exercise')"
        class="text-gray-400 hover:text-red-500 p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
      >
        <el-icon><i-ep-delete /></el-icon>
      </button>
    </div>

    <div
      class="grid grid-cols-12 gap-2 px-3 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-center"
    >
      <div class="col-span-1">set</div>
      <div class="col-span-3">kg</div>
      <div class="col-span-3">次數</div>
      <div class="col-span-2">RPE</div>
      <div class="col-span-2">組休</div>
      <div class="col-span-1"></div>
    </div>

    <div class="px-3 pb-3 space-y-2">
      <div
        v-for="(set, idx) in exercise.sets"
        :key="set._tempId"
        class="grid grid-cols-12 gap-2 items-center"
      >
        <div class="col-span-1 flex justify-center">
          <div
            class="w-6 h-6 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-gray-500 dark:text-gray-400"
          >
            {{ idx + 1 }}
          </div>
        </div>

        <div class="col-span-3">
          <el-input-number
            v-model="set.weight"
            :aria-label="`${exercise.name || '動作'}第 ${idx + 1} 組重量`"
            :min="0"
            v-bind="WORKOUT_INPUT.weight"
            :controls="false"
            class="w-full! workout-set-input"
            placeholder="0"
          />
        </div>

        <div class="col-span-3">
          <input
            v-model.number="set.reps"
            type="number"
            :aria-label="`${exercise.name || '動作'}第 ${idx + 1} 組次數`"
            min="1"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all placeholder-gray-300"
            placeholder="1"
          />
        </div>

        <div class="col-span-2">
          <el-input-number
            v-model="set.rpe"
            :aria-label="`${exercise.name || '動作'}第 ${idx + 1} 組 RPE`"
            :min="0"
            :max="10"
            v-bind="WORKOUT_INPUT.rpe"
            :controls="false"
            class="w-full! workout-set-input"
            placeholder="-"
          />
        </div>

        <div class="col-span-2 flex justify-center">
          <button
            type="button"
            :aria-label="`開始 ${exercise.name || '動作'}第 ${idx + 1} 組休息計時`"
            @click="triggerRest(set)"
            class="text-indigo-500 hover:text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 p-1.5 rounded-lg transition-colors active:scale-95 flex items-center gap-1 w-full justify-center"
          >
            <el-icon><i-ep-timer /></el-icon>
            <span v-if="set.rest_seconds" class="text-[10px] font-bold"
              >{{ set.rest_seconds }}s</span
            >
          </button>
        </div>

        <div class="col-span-1 flex justify-center">
          <button
            type="button"
            :aria-label="`移除 ${exercise.name || '動作'}第 ${idx + 1} 組`"
            @click="handleRemoveSet(idx)"
            class="text-gray-300 hover:text-red-400 transition-colors p-1"
          >
            <el-icon><i-ep-delete /></el-icon>
          </button>
        </div>
      </div>

      <button
        type="button"
        @click="handleAddSet"
        :disabled="disableAddSet"
        class="w-full py-2.5 mt-2 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 text-xs font-bold text-gray-400 hover:text-indigo-500 hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-zinc-800 transition-all flex items-center justify-center gap-1 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-gray-400 disabled:hover:border-gray-200"
      >
        <el-icon><i-ep-plus /></el-icon> 新增一組 (Add Set)
      </button>
    </div>
  </div>
</template>

<style scoped>
.workout-set-input :deep(.el-input__wrapper) {
  padding: 0 8px;
  background-color: var(--el-fill-color-light);
  box-shadow: none;
  border-radius: 0.5rem;
}

.workout-set-input :deep(.el-input__inner) {
  text-align: center;
  font-weight: 700;
  height: 2.25rem;
}
</style>
