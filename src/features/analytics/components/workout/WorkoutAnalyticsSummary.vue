<script setup lang="ts">
import type { SummaryPartGroup, SummaryPivotExercise } from '../../types'

const props = defineProps<{
  summary: { totalParts: number; totalExercises: number; totalRecords: number }
  hasDashboardData: boolean
  summaryPartGroups: SummaryPartGroup[]
}>()

const selectedSummaryKey = defineModel<string>('selectedSummaryKey', { required: true })

const selectedPartName = ref('')

const buildKey = (partName: string, exerciseId: number): string => `${partName}::${exerciseId}`

const parseSummaryKey = (key: string): { partName: string; exerciseId: number } | null => {
  const separatorIndex = key.indexOf('::')
  if (separatorIndex <= 0) return null
  const partName = key.slice(0, separatorIndex)
  const exerciseId = Number(key.slice(separatorIndex + 2))
  if (!partName || !Number.isFinite(exerciseId)) return null
  return { partName, exerciseId }
}

const activePartGroup = computed(() => {
  return props.summaryPartGroups.find((group) => group.partName === selectedPartName.value) ?? null
})

const syncPartFromKey = (key: string) => {
  const parsed = parseSummaryKey(key)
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

  const parsed = parseSummaryKey(selectedSummaryKey.value)
  const hasExerciseInPart =
    parsed?.partName === partName &&
    group.exercises.some((exercise) => exercise.exerciseId === parsed.exerciseId)

  if (!hasExerciseInPart) {
    const firstExercise = group.exercises[0]
    if (firstExercise) {
      selectedSummaryKey.value = buildKey(partName, firstExercise.exerciseId)
    }
  }
}

const selectExercise = (partName: string, exercise: SummaryPivotExercise) => {
  selectedPartName.value = partName
  selectedSummaryKey.value = buildKey(partName, exercise.exerciseId)
}

const isExerciseSelected = (partName: string, exerciseId: number): boolean => {
  return selectedSummaryKey.value === buildKey(partName, exerciseId)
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
  { deep: true },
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
        <div class="flex flex-wrap justify-center gap-2">
          <button
            v-for="group in summaryPartGroups"
            :key="group.partName"
            type="button"
            class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
            :class="
              selectedPartName === group.partName
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
            "
            @click="selectPart(group.partName)"
          >
            {{ group.partName }}
          </button>
        </div>

        <div
          v-if="activePartGroup && activePartGroup.exercises.length > 0"
          class="flex flex-wrap justify-center gap-2 pt-3 border-t border-gray-100 dark:border-zinc-700"
        >
          <button
            v-for="exercise in activePartGroup.exercises"
            :key="`${activePartGroup.partName}-${exercise.exerciseId}`"
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border transition-all"
            :class="
              isExerciseSelected(activePartGroup.partName, exercise.exerciseId)
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
            "
            @click="selectExercise(activePartGroup.partName, exercise)"
          >
            {{ exercise.exerciseName }}
          </button>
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
