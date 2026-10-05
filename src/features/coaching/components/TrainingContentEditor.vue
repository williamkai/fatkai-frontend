<script setup lang="ts">
import type { ExerciseItem } from '@/features/exercise-library/types'
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import type { EditableContent } from '../types'
import {
  TRAINING_NOTE_MAX_LENGTH,
  TRAINING_TITLE_MAX_LENGTH,
  addExerciseToContent,
  addSetToExercise,
  countSets,
  removeSetFromExercise,
} from '../utils/trainingContent'

/**
 * 課表內容編輯器（模板、計畫某天、特別安排共用）：標題、備註、動作與各組目標。
 * 目標不是實際成果；動作只能是 Public Exercise，選到自己 Fork 的動作會自動改用其公開來源。
 */
const content = defineModel<EditableContent>({ required: true })

const showExerciseSelector = ref(false)

const setCount = computed(() => countSets(content.value))
const isFull = computed(() => setCount.value >= WORKOUT_SETS_MAX_PER_SESSION)

const handleAddExercise = (exercise: ExerciseItem): void => {
  const result = addExerciseToContent(content.value, exercise)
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
  <div class="space-y-4" data-test="training-content-editor">
    <el-input
      v-model="content.title"
      placeholder="標題（選填，例如：推日）"
      :maxlength="TRAINING_TITLE_MAX_LENGTH"
      data-test="content-title"
    />
    <el-input
      v-model="content.note"
      type="textarea"
      :rows="2"
      placeholder="備註（選填，例如：有氧 30 分鐘，或休息日說明）"
      :maxlength="TRAINING_NOTE_MAX_LENGTH"
      show-word-limit
      data-test="content-note"
    />

    <div
      v-for="(exercise, exerciseIndex) in content.exercises"
      :key="exercise._id"
      data-test="content-exercise"
      class="rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-3 space-y-2"
    >
      <div class="flex items-center justify-between gap-2">
        <p class="font-bold text-sm dark:text-white truncate">
          {{ exercise.name }}
          <span v-if="exercise.part" class="text-xs font-normal text-gray-400">{{
            exercise.part
          }}</span>
          <el-tag v-if="exercise.unavailable" size="small" type="danger" class="ml-1">
            已無法使用
          </el-tag>
        </p>
        <el-button
          size="small"
          link
          type="danger"
          data-test="exercise-remove"
          @click="removeExercise(exerciseIndex)"
        >
          移除動作
        </el-button>
      </div>

      <div
        class="grid grid-cols-[1.5rem_repeat(4,minmax(0,1fr))_1.5rem] gap-1 text-[10px] text-gray-400"
      >
        <span></span>
        <span>重量 kg</span>
        <span>次數</span>
        <span>RPE</span>
        <span>休息 秒</span>
        <span></span>
      </div>

      <div v-for="(set, setIndex) in exercise.sets" :key="set._id" class="space-y-1">
        <div
          data-test="content-set"
          class="grid grid-cols-[1.5rem_repeat(4,minmax(0,1fr))_1.5rem] gap-1 items-center"
        >
          <span class="text-xs text-gray-400">{{ setIndex + 1 }}</span>
          <el-input-number
            v-model="set.weight"
            :min="0"
            :max="999999.99"
            :precision="2"
            :controls="false"
            size="small"
            class="w-full!"
          />
          <el-input-number
            :model-value="set.reps"
            :min="1"
            :precision="0"
            :controls="false"
            size="small"
            class="w-full!"
            @update:model-value="(v: number | undefined) => (set.reps = v ?? 1)"
          />
          <el-input-number
            v-model="set.rpe"
            :min="1"
            :max="10"
            :precision="1"
            :controls="false"
            size="small"
            class="w-full!"
          />
          <el-input-number
            v-model="set.rest_seconds"
            :min="0"
            :precision="0"
            :controls="false"
            size="small"
            class="w-full!"
          />
          <button
            type="button"
            aria-label="移除這一組"
            data-test="set-remove"
            class="text-gray-300 hover:text-red-500"
            @click="removeSetFromExercise(content, exerciseIndex, setIndex)"
          >
            <el-icon><i-ep-close /></el-icon>
          </button>
        </div>
        <el-input
          v-model="set.note"
          size="small"
          placeholder="這一組的備註（選填）"
          :maxlength="TRAINING_NOTE_MAX_LENGTH"
        />
      </div>

      <el-button
        size="small"
        round
        data-test="set-add"
        :disabled="isFull"
        @click="handleAddSet(exerciseIndex)"
      >
        新增一組
      </el-button>
    </div>

    <div class="flex items-center justify-between">
      <el-button
        round
        data-test="exercise-add"
        :disabled="isFull"
        @click="showExerciseSelector = true"
      >
        <el-icon class="mr-1"><i-ep-plus /></el-icon>新增動作
      </el-button>
      <span class="text-xs text-gray-400"
        >{{ setCount }} / {{ WORKOUT_SETS_MAX_PER_SESSION }} 組</span
      >
    </div>

    <slot name="actions" />

    <ExerciseSelectorDrawer v-model:visible="showExerciseSelector" @select="handleAddExercise" />
  </div>
</template>
