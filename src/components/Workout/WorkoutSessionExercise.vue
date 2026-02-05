<script setup lang="ts">
import { Delete, Plus, Timer } from '@element-plus/icons-vue'
import type { CreateWorkoutSetData } from '@/api/workout-log'

// 定義這個元件需要的資料
// 我們把 Set 的介面稍微擴充，加入前端需要的 id (用來做 v-for key)
export interface SessionSet extends CreateWorkoutSetData {
  _tempId: number // 前端專用的唯一 ID，避免刪除時 index 跑掉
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
  (e: 'start-rest', seconds: number): void
  (e: 'add-set'): void // 新增通知
  (e: 'remove-set', idx: number): void // 新增通知
}>()

// --- 組數操作 ---
const handleAddSet = () => {
  emit('add-set')
}

const handleRemoveSet = (setIndex: number) => {
  emit('remove-set', setIndex)
}

// 點擊「計時」按鈕
const triggerRest = (set: SessionSet) => {
  // 預設休息 90秒，也可以根據 set 的歷史數據來設定
  emit('start-rest', 90)
  // 未來優化：倒數結束後，可以自動把秒數回填到 set.rest_seconds
  set.rest_seconds = 90
}
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-sm"
  >
    <div
      class="p-3 bg-gray-50 dark:bg-zinc-800/50 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center"
    >
      <div class="flex items-center gap-2">
        <span class="text-lg font-bold text-gray-800 dark:text-white">{{ exercise.name }}</span>
        <span
          class="text-[10px] px-1.5 py-0.5 bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded font-bold"
        >
          {{ exercise.part }}
        </span>
      </div>
      <button @click="emit('remove-exercise')" class="text-gray-400 hover:text-red-500 p-1">
        <el-icon><Delete /></el-icon>
      </button>
    </div>

    <div
      class="grid grid-cols-12 gap-2 px-3 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-center"
    >
      <div class="col-span-1">Set</div>
      <div class="col-span-3">kg</div>
      <div class="col-span-3">Reps</div>
      <div class="col-span-2">RPE</div>
      <div class="col-span-2">Rest</div>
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
            class="w-6 h-6 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-gray-500"
          >
            {{ idx + 1 }}
          </div>
        </div>
        <div class="col-span-3">
          <input
            v-model.number="set.weight"
            type="number"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="0"
          />
        </div>
        <div class="col-span-3">
          <input
            v-model.number="set.reps"
            type="number"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="0"
          />
        </div>
        <div class="col-span-2">
          <input
            v-model.number="set.rpe"
            type="number"
            max="10"
            class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-500 dark:text-gray-400 outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="-"
          />
        </div>
        <div class="col-span-2 flex justify-center">
          <button
            @click="triggerRest(set)"
            class="text-indigo-500 hover:text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 p-1.5 rounded-lg transition-colors"
          >
            <el-icon><Timer /></el-icon>
          </button>
        </div>

        <div class="col-span-1 flex justify-center">
          <button
            @click="handleRemoveSet(idx)"
            class="text-gray-300 hover:text-red-400 transition-colors"
          >
            <el-icon><Delete /></el-icon>
          </button>
        </div>
      </div>

      <button
        @click="handleAddSet"
        class="w-full py-2 mt-2 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 text-xs font-bold text-gray-400 hover:text-indigo-500 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all flex items-center justify-center gap-1"
      >
        <el-icon><Plus /></el-icon> Add Set
      </button>
    </div>
  </div>
</template>
