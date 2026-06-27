<script setup lang="ts">
import { WORKOUT_INPUT } from '@/core/constants'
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

const handleDateChange = (type: 'start' | 'end', value: string) => {
  if (type === 'start') {
    emit('update:startDate', value)
    if (props.endDate && value > props.endDate) {
      emit('update:endDate', value)
    }
    return
  }
  emit('update:endDate', value)
  if (props.startDate && value < props.startDate) {
    emit('update:startDate', value)
  }
}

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
      <div class="flex items-center justify-center gap-2">
        <el-date-picker
          :model-value="startDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="開始日期"
          class="w-42 md:w-56"
          @update:model-value="handleDateChange('start', String($event ?? ''))"
        />
        <span class="shrink-0 text-center text-sm font-bold text-gray-400 dark:text-zinc-500"
          >~</span
        >
        <el-date-picker
          :model-value="endDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="結束日期"
          class="w-42 md:w-56"
          @update:model-value="handleDateChange('end', String($event ?? ''))"
        />
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-3 md:max-w-5xl md:mx-auto w-full">
      <div class="space-y-1">
        <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
          訓練標題
        </p>
        <el-select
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
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        <div
          v-for="exercise in selectedExercises"
          :key="exercise.id"
          class="rounded-xl border border-gray-200 dark:border-zinc-700 p-2 flex items-center justify-between gap-3"
        >
          <span class="text-sm font-bold text-gray-700 dark:text-zinc-200">{{
            exerciseLabel(exercise)
          }}</span>
          <el-input-number
            :model-value="minWeightThresholds[exercise.id]"
            :min="0"
            v-bind="WORKOUT_INPUT.weight"
            :step="2.5"
            controls-position="right"
            placeholder="不限"
            @update:model-value="handleThresholdChange(exercise.id, $event as number | null)"
          />
        </div>
      </div>
    </div>

    <div class="flex justify-center gap-2 pt-1">
      <el-button plain :disabled="loading" @click="emit('reset')">重設</el-button>
      <el-button type="primary" :loading="loading" @click="emit('search')">套用篩選</el-button>
    </div>
  </BaseCard>
</template>
