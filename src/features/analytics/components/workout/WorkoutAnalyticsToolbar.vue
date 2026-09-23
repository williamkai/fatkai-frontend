<script setup lang="ts">
import { WORKOUT_INPUT } from '@/config/inputPrecision'
import type { AnalyticsExerciseOption, ExerciseThresholdMap } from '../../types'

interface Props {
  startDate: string
  endDate: string
  sessionTitles: string[]
  exerciseParts: string[]
  exerciseIds: number[]
  sessionTitleOptions: string[]
  exercisePartOptions: string[]
  exerciseOptions: AnalyticsExerciseOption[]
  minWeightThresholds: ExerciseThresholdMap
  loading?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
  (e: 'update:sessionTitles', value: string[]): void
  (e: 'update:exerciseParts', value: string[]): void
  (e: 'update:exerciseIds', value: number[]): void
  (e: 'update:minWeightThresholds', value: ExerciseThresholdMap): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const exerciseLabel = (exercise: AnalyticsExerciseOption): string => {
  const partLabel = exercise.part ? `(${exercise.part})` : ''
  return `${exercise.name} ${partLabel}`.trim()
}

const selectedExercises = computed(() => {
  const selectedIds = new Set(props.exerciseIds)
  return props.exerciseOptions.filter((exercise) => selectedIds.has(exercise.id))
})

const handleThresholdChange = (exerciseId: number, value: number | null) => {
  emit('update:minWeightThresholds', {
    ...props.minWeightThresholds,
    [exerciseId]: value,
  })
}
</script>

<template>
  <BaseCard class="space-y-4 app-custom-form">
    <div class="space-y-1 md:max-w-2xl md:mx-auto w-full">
      <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
        日期區間
      </p>
      <BaseDateRangePicker
        :start-date="startDate"
        :end-date="endDate"
        start-aria-label="健身分析開始日期"
        end-aria-label="健身分析結束日期"
        @update:start-date="emit('update:startDate', $event)"
        @update:end-date="emit('update:endDate', $event)"
      />
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-3 md:max-w-5xl md:mx-auto w-full">
      <div class="space-y-1">
        <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
          訓練標題
        </p>
        <el-select
          aria-label="訓練標題篩選"
          :model-value="sessionTitles"
          multiple
          collapse-tags
          collapse-tags-tooltip
          placeholder="全部標題"
          class="w-full"
          @update:model-value="emit('update:sessionTitles', $event)"
        >
          <el-option
            v-for="title in sessionTitleOptions"
            :key="title"
            :label="title"
            :value="title"
          />
        </el-select>
      </div>

      <div class="space-y-1">
        <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
          訓練部位
        </p>
        <el-select
          aria-label="訓練部位篩選"
          :model-value="exerciseParts"
          multiple
          collapse-tags
          collapse-tags-tooltip
          placeholder="全部部位"
          class="w-full"
          @update:model-value="emit('update:exerciseParts', $event)"
        >
          <el-option v-for="part in exercisePartOptions" :key="part" :label="part" :value="part" />
        </el-select>
      </div>

      <div class="space-y-1">
        <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
          訓練動作
        </p>
        <el-select
          aria-label="訓練動作篩選"
          :model-value="exerciseIds"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          placeholder="全部動作"
          class="w-full"
          @update:model-value="emit('update:exerciseIds', $event)"
        >
          <el-option
            v-for="exercise in exerciseOptions"
            :key="exercise.id"
            :label="exerciseLabel(exercise)"
            :value="exercise.id"
          />
        </el-select>
      </div>
    </div>

    <div v-if="selectedExercises.length > 0" class="space-y-2">
      <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
        設定最小重量門檻（kg）
      </p>
      <ul class="grid grid-cols-1 md:grid-cols-2 gap-2">
        <li
          v-for="exercise in selectedExercises"
          :key="exercise.id"
          class="rounded-xl border border-gray-200 dark:border-zinc-700 p-2 flex items-center justify-between gap-3"
        >
          <span class="text-sm font-bold text-gray-700 dark:text-zinc-200">{{
            exerciseLabel(exercise)
          }}</span>
          <el-input-number
            :aria-label="`${exerciseLabel(exercise)} 最小重量門檻`"
            :model-value="minWeightThresholds[exercise.id]"
            :min="0"
            v-bind="WORKOUT_INPUT.weight"
            :step="2.5"
            controls-position="right"
            placeholder="不限"
            @update:model-value="handleThresholdChange(exercise.id, $event as number | null)"
          />
        </li>
      </ul>
    </div>

    <div class="flex justify-center gap-2 pt-1">
      <el-button plain :disabled="loading" @click="emit('reset')">重設</el-button>
      <el-button type="primary" :loading="loading" @click="emit('search')">套用篩選</el-button>
    </div>
  </BaseCard>
</template>
