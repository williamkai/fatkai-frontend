<script setup lang="ts">
import { Delete, Plus, Timer } from '@element-plus/icons-vue'
import type { CreateWorkoutSetData } from '@/api/workout-log'

// 定義資料介面
export interface SessionSet extends CreateWorkoutSetData {
  _tempId: number
}

export interface SessionExerciseItem {
  exercise_id: number
  name: string
  part: string
  sets: SessionSet[]
}

defineProps<{
  exercise: SessionExerciseItem
  index: number
}>()

const emit = defineEmits<{
  (e: 'remove-exercise'): void
  (e: 'start-rest', set: SessionSet): void
  (e: 'add-set'): void
  (e: 'remove-set', idx: number): void
}>()

// --- 邏輯操作 ---
const handleAddSet = () => {
  emit('add-set')
}

const handleRemoveSet = (setIndex: number) => {
  emit('remove-set', setIndex)
}

const triggerRest = (set: SessionSet) => {
  // 目前先預設 90 秒，之後我們可以做一個設定功能
  // 這裡的邏輯是：點擊時開始倒數
  emit('start-rest', set)
  // 同時預填這組休息了 90 秒 (如果使用者沒改的話)
  if (!set.rest_seconds) {
    set.rest_seconds = 90
  }
}
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-sm transition-colors"
  >
    <div
      class="p-3 bg-gray-50 dark:bg-zinc-800/50 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center"
    >
      <div class="flex items-center gap-2">
        <span class="text-base sm:text-lg font-bold text-gray-800 dark:text-white">{{
          exercise.name
        }}</span>
        <span
          class="text-[10px] px-1.5 py-0.5 bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded font-bold"
        >
          {{ exercise.part }}
        </span>
      </div>
      <button
        @click="emit('remove-exercise')"
        class="text-gray-400 hover:text-red-500 p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
      >
        <el-icon><Delete /></el-icon>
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
          <input
            v-model.number="set.weight"
            type="number"
            min="0"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all placeholder-gray-300"
            placeholder="0"
          />
        </div>

        <div class="col-span-3">
          <input
            v-model.number="set.reps"
            type="number"
            min="0"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all placeholder-gray-300"
            placeholder="0"
          />
        </div>

        <div class="col-span-2">
          <input
            v-model.number="set.rpe"
            type="number"
            min="0"
            max="10"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-500 dark:text-gray-400 outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all placeholder-gray-300"
            placeholder="-"
          />
        </div>

        <div class="col-span-2 flex justify-center">
          <button
            @click="triggerRest(set)"
            class="text-indigo-500 hover:text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 p-1.5 rounded-lg transition-colors active:scale-95 flex items-center gap-1 w-full justify-center"
          >
            <el-icon><Timer /></el-icon>
            <span v-if="set.rest_seconds" class="text-[10px] font-bold"
              >{{ set.rest_seconds }}s</span
            >
          </button>
        </div>

        <div class="col-span-1 flex justify-center">
          <button
            @click="handleRemoveSet(idx)"
            class="text-gray-300 hover:text-red-400 transition-colors p-1"
          >
            <el-icon><Delete /></el-icon>
          </button>
        </div>
      </div>

      <button
        @click="handleAddSet"
        class="w-full py-2.5 mt-2 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 text-xs font-bold text-gray-400 hover:text-indigo-500 hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-zinc-800 transition-all flex items-center justify-center gap-1 active:scale-[0.99]"
      >
        <el-icon><Plus /></el-icon> 新增一組 (Add Set)
      </button>
    </div>
  </div>
</template>
