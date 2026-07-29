<script setup lang="ts">
import type { AnalyticsSegmentedControlOption } from '../AnalyticsSegmentedControl.vue'
import type { SummaryPartGroup, SummaryPivotExercise } from '../../types'
import {
  buildWorkoutSummarySelectionKey,
  parseWorkoutSummarySelectionKey,
} from '../../utils/workoutSummarySelectionKey'

const props = defineProps<{
  summary: { totalParts: number; totalExercises: number; totalRecords: number }
  hasDashboardData: boolean
  summaryPartGroups: SummaryPartGroup[]
}>()

const selectedSummaryKey = defineModel<string>('selectedSummaryKey', { required: true })

const selectedPartName = ref('')

const activePartGroup = computed(() => {
  return props.summaryPartGroups.find((group) => group.partName === selectedPartName.value) ?? null
})

const syncPartFromKey = (key: string) => {
  const parsed = parseWorkoutSummarySelectionKey(key)
  if (!parsed) return
  const group = props.summaryPartGroups.find((item) => item.partName === parsed.partName)
  if (group) {
    selectedPartName.value = parsed.partName
  }
}

const ensureValidPartSelection = () => {
  if (props.summaryPartGroups.length === 0) {
    selectedPartName.value = ''
    return
  }
  const currentGroup = props.summaryPartGroups.find(
    (group) => group.partName === selectedPartName.value,
  )
  if (!currentGroup) {
    selectedPartName.value = props.summaryPartGroups[0]?.partName ?? ''
  }
}

const selectPart = (partName: string) => {
  const group = props.summaryPartGroups.find((item) => item.partName === partName)
  if (!group || group.exercises.length === 0) return

  selectedPartName.value = partName

  const parsed = parseWorkoutSummarySelectionKey(selectedSummaryKey.value)
  const hasExerciseInPart =
    parsed?.partName === partName &&
    group.exercises.some((exercise) => exercise.exerciseId === parsed.exerciseId)

  if (!hasExerciseInPart) {
    const firstExercise = group.exercises[0]
    if (firstExercise) {
      selectedSummaryKey.value = buildWorkoutSummarySelectionKey(partName, firstExercise.exerciseId)
    }
  }
}

const selectExercise = (partName: string, exercise: SummaryPivotExercise) => {
  selectedPartName.value = partName
  selectedSummaryKey.value = buildWorkoutSummarySelectionKey(partName, exercise.exerciseId)
}

const isExerciseSelected = (partName: string, exerciseId: number): boolean => {
  return selectedSummaryKey.value === buildWorkoutSummarySelectionKey(partName, exerciseId)
}

const partOptions = computed<AnalyticsSegmentedControlOption[]>(() =>
  props.summaryPartGroups.map((group) => ({ label: group.partName, value: group.partName })),
)

const exerciseOptions = computed<AnalyticsSegmentedControlOption[]>(() =>
  (activePartGroup.value?.exercises ?? []).map((exercise) => ({
    label: exercise.exerciseName,
    value: String(exercise.exerciseId),
  })),
)

const selectedExerciseValue = computed<string>(() => {
  const group = activePartGroup.value
  if (!group) return ''
  const selected = group.exercises.find((exercise) =>
    isExerciseSelected(group.partName, exercise.exerciseId),
  )
  return selected ? String(selected.exerciseId) : ''
})

const handleExerciseSelect = (value: string): void => {
  const group = activePartGroup.value
  if (!group) return
  const exercise = group.exercises.find((item) => String(item.exerciseId) === value)
  if (exercise) selectExercise(group.partName, exercise)
}

watch(
  () => selectedSummaryKey.value,
  (key) => {
    if (key) syncPartFromKey(key)
  },
  { immediate: true },
)

watch(
  () => props.summaryPartGroups,
  () => {
    ensureValidPartSelection()
    if (selectedSummaryKey.value) {
      syncPartFromKey(selectedSummaryKey.value)
    }
  },
)
</script>

<template>
  <div>
    <BaseCard class="space-y-4">
      <h3 class="font-bold text-lg text-center">健身分析總覽</h3>
      <div class="grid grid-cols-3 gap-2 sm:gap-6">
        <div class="min-w-0 text-center">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            訓練部位數
          </p>
          <p
            class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ summary.totalParts }}
          </p>
        </div>
        <div class="min-w-0 text-center border-x border-gray-100 dark:border-zinc-700 px-1 sm:px-2">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            涵蓋動作數
          </p>
          <p
            class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ summary.totalExercises }}
          </p>
        </div>
        <div class="min-w-0 text-center">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            資料紀錄筆數
          </p>
          <p
            class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums"
          >
            {{ summary.totalRecords }}
          </p>
        </div>
      </div>

      <div v-if="hasDashboardData && summaryPartGroups.length > 0" class="space-y-3">
        <AnalyticsSegmentedControl
          :options="partOptions"
          :model-value="selectedPartName"
          @update:model-value="selectPart"
        />

        <div
          v-if="activePartGroup && activePartGroup.exercises.length > 0"
          class="pt-3 border-t border-gray-100 dark:border-zinc-700"
        >
          <AnalyticsSegmentedControl
            :options="exerciseOptions"
            :model-value="selectedExerciseValue"
            text-size-class="text-xs sm:text-sm"
            @update:model-value="handleExerciseSelect"
          />
        </div>
      </div>

      <BaseEmptyState
        v-if="hasDashboardData && summaryPartGroups.length === 0"
        icon="🗂️"
        title="目前篩選條件下沒有資料"
        description="請調整日期或篩選條件。"
      />
    </BaseCard>
  </div>
</template>
