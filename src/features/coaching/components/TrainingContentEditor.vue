<script setup lang="ts">
import type { ExerciseItem } from '@/features/exercise-library/types'
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import type { EditableContent } from '../types'
import TrainingExerciseImage from './TrainingExerciseImage.vue'
import TrainingExerciseHeader from './TrainingExerciseHeader.vue'
import {
  TRAINING_NOTE_MAX_LENGTH,
  TRAINING_TITLE_MAX_LENGTH,
  addExerciseToContent,
  addSetToExercise,
  countSets,
  removeSetFromExercise,
} from '../utils/trainingContent'
import { resolveServerExercise } from '../utils/resolveServerExercise'

/**
 * 課表內容編輯器（模板、計畫某天、指定日期安排共用）：標題、備註、動作與各組目標。
 * 目標不是實際成果；動作只能是 Public Exercise，選到自己 Fork 的動作會自動改用其公開來源。
 */
const content = defineModel<EditableContent>({ required: true })

const showExerciseSelector = ref(false)

const setCount = computed(() => countSets(content.value))
const isFull = computed(() => setCount.value >= WORKOUT_SETS_MAX_PER_SESSION)

const handleAddExercise = async (exercise: ExerciseItem): Promise<void> => {
  const resolved = await resolveServerExercise(exercise)
  if (resolved.status === 'unsynced') {
    ElMessage.warning('這個動作尚未同步到伺服器，請連線並同步後再加入課表')
    return
  }
  const result = addExerciseToContent(content.value, resolved.exercise)
  if (result === 'private') {
    ElMessage.warning('這是私人動作，課表只能使用公開動作')
    return
  }
  if (result === 'full') {
    ElMessage.warning(`課表最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組`)
    return
  }
  showExerciseSelector.value = false
}

const handleAddSet = (exerciseIndex: number): void => {
  if (!addSetToExercise(content.value, exerciseIndex)) {
    ElMessage.warning(`課表最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組`)
  }
}

const removeExercise = (exerciseIndex: number): void => {
  content.value.exercises.splice(exerciseIndex, 1)
}
</script>

<template>
  <div class="coaching-editor space-y-5" data-test="training-content-editor">
    <section
      class="rounded-2xl text-center border border-gray-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 sm:p-5"
    >
      <h3 class="mb-4 text-sm font-bold text-gray-800 dark:text-zinc-100">基本資訊</h3>
      <div class="space-y-4">
        <label class="block space-y-2">
          <span class="text-xs font-medium text-gray-600 dark:text-zinc-300"
            >訓練名稱 <span class="text-gray-400 dark:text-zinc-500">（選填）</span></span
          >
          <el-input
            v-model="content.title"
            aria-label="訓練名稱"
            placeholder="例如：推日、下肢訓練"
            :maxlength="TRAINING_TITLE_MAX_LENGTH"
            data-test="content-title"
          />
        </label>
        <label class="block space-y-2">
          <span class="text-xs font-medium text-gray-600 dark:text-zinc-300"
            >訓練備註 <span class="text-gray-400 dark:text-zinc-500">（選填）</span></span
          >
          <el-input
            v-model="content.note"
            aria-label="訓練備註"
            type="textarea"
            :rows="3"
            placeholder="補充訓練重點、有氧安排或休息日說明"
            :maxlength="TRAINING_NOTE_MAX_LENGTH"
            show-word-limit
            data-test="content-note"
          />
        </label>
      </div>
    </section>

    <div class="flex flex-wrap items-center justify-center gap-3 px-1">
      <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-100">訓練動作</h3>
      <span
        class="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
        >{{ setCount }} / {{ WORKOUT_SETS_MAX_PER_SESSION }} 組</span
      >
    </div>

    <div
      v-if="content.exercises.length === 0"
      class="rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-8 text-center dark:border-zinc-700 dark:bg-zinc-900"
    >
      <div aria-hidden="true" class="mb-3 text-4xl">🏋️</div>
      <p class="text-sm font-semibold text-gray-700 dark:text-zinc-200">開始安排訓練動作</p>
      <p class="mt-1 text-xs leading-relaxed text-gray-500 dark:text-zinc-400">
        新增動作後，設定各組的重量、次數與休息時間。
      </p>
    </div>

    <section
      v-for="(exercise, exerciseIndex) in content.exercises"
      :key="exercise._id"
      data-test="content-exercise"
      class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
    >
      <TrainingExerciseHeader
        :index="exerciseIndex"
        :name="exercise.name"
        :part="exercise.part"
        :set-count="exercise.sets.length"
        :unavailable="exercise.unavailable"
      >
        <template #image>
          <TrainingExerciseImage
            :name="exercise.name"
            :part="exercise.part"
            :image-url="exercise.image_url"
          />
        </template>
        <template #actions>
          <button
            type="button"
            :aria-label="`移除動作：${exercise.name}`"
            title="移除動作"
            data-test="exercise-remove"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-zinc-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
            @click="removeExercise(exerciseIndex)"
          >
            <el-icon><i-ep-delete /></el-icon>
          </button>
        </template>
      </TrainingExerciseHeader>

      <div class="space-y-3 p-3 sm:p-4">
        <div
          v-for="(set, setIndex) in exercise.sets"
          :key="set._id"
          data-test="content-set"
          class="space-y-3 rounded-xl border border-gray-100 bg-gray-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/50"
        >
          <div class="grid grid-cols-[2rem_minmax(0,1fr)_2rem] items-center">
            <span
              class="col-start-2 text-center text-xs font-semibold text-gray-600 dark:text-zinc-300"
              >第 {{ setIndex + 1 }} 組</span
            >
            <button
              type="button"
              aria-label="移除這一組"
              data-test="set-remove"
              class="col-start-3 flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-zinc-500 dark:hover:bg-red-500/15 dark:hover:text-red-400"
              @click="removeSetFromExercise(content, exerciseIndex, setIndex)"
            >
              <el-icon><i-ep-close /></el-icon>
            </button>
          </div>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label class="min-w-0 space-y-1.5 text-center">
              <span class="block text-xs text-gray-500 dark:text-zinc-400">重量（kg）</span>
              <el-input-number
                v-model="set.weight"
                aria-label="重量（kg）"
                :min="0"
                :max="999999.99"
                :precision="2"
                :step="2.5"
                controls-position="right"
                placeholder="選填"
              />
            </label>
            <label class="min-w-0 space-y-1.5 text-center">
              <span class="block text-xs text-gray-500 dark:text-zinc-400">次數</span>
              <el-input-number
                :model-value="set.reps"
                aria-label="次數"
                :min="1"
                :precision="0"
                :step="1"
                controls-position="right"
                @update:model-value="(v: number | undefined) => (set.reps = v ?? 1)"
              />
            </label>
            <label class="min-w-0 space-y-1.5 text-center">
              <span class="block text-xs text-gray-500 dark:text-zinc-400">RPE（1–10）</span>
              <el-input-number
                v-model="set.rpe"
                aria-label="RPE（1–10）"
                :min="1"
                :max="10"
                :precision="1"
                :step="0.5"
                controls-position="right"
                placeholder="選填"
              />
            </label>
            <label class="min-w-0 space-y-1.5 text-center">
              <span class="block text-xs text-gray-500 dark:text-zinc-400">建議組休（秒）</span>
              <el-input-number
                v-model="set.rest_seconds"
                aria-label="建議組間休息（秒）"
                :min="0"
                :precision="0"
                :step="15"
                controls-position="right"
                placeholder="選填"
              />
            </label>
          </div>
          <el-input
            v-model="set.note"
            aria-label="這一組的備註"
            placeholder="這一組的備註（選填）"
            :maxlength="TRAINING_NOTE_MAX_LENGTH"
          />
        </div>
        <el-button
          round
          class="h-11! w-full! border-dashed!"
          data-test="set-add"
          :disabled="isFull"
          @click="handleAddSet(exerciseIndex)"
        >
          <el-icon class="mr-1"><i-ep-plus /></el-icon>新增一組
        </el-button>
      </div>
    </section>

    <p
      v-if="content.exercises.length > 0"
      class="px-1 text-xs leading-relaxed text-gray-500 dark:text-zinc-400"
    >
      建議組休會在學員匯入課表時加入訓練備註；實際組休由學員操作休息計時器記錄。
    </p>

    <el-button
      round
      class="h-11! w-full! border-dashed!"
      data-test="exercise-add"
      :disabled="isFull"
      @click="showExerciseSelector = true"
    >
      <el-icon class="mr-1"><i-ep-plus /></el-icon>新增訓練動作
    </el-button>
    <div
      v-if="$slots.actions"
      class="rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
    >
      <p class="mb-3 text-xs font-medium text-gray-500 dark:text-zinc-400">快速安排</p>
      <slot name="actions" />
    </div>

    <ExerciseSelectorDrawer
      v-model:visible="showExerciseSelector"
      public-only
      @select="handleAddExercise"
    />
  </div>
</template>
