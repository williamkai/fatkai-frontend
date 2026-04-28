<script setup lang="ts">
import type { SummaryPartGroup } from '../types'

defineProps<{
  summary: { totalParts: number; totalExercises: number; totalRecords: number }
  hasDashboardData: boolean
  filteredSummaryPartGroups: SummaryPartGroup[]
  summaryPartOptions: Array<{ label: string; value: string }>
  summaryExerciseOptions: Array<{ label: string; value: number | 'all' }>
}>()

const selectedPart = defineModel<string>('selectedPart', { required: true })
const selectedExerciseId = defineModel<number | 'all'>('selectedExerciseId', { required: true })
</script>

<template>
  <div class="space-y-4">
    <BaseCard>
      <div class="grid grid-cols-3 gap-2 sm:gap-6">
        <div class="min-w-0 text-center">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            訓練部位數
          </p>
          <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {{ summary.totalParts }}
          </p>
        </div>
        <div
          class="min-w-0 text-center border-x border-gray-100 dark:border-zinc-700 px-1 sm:px-2"
        >
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            涵蓋動作數
          </p>
          <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {{ summary.totalExercises }}
          </p>
        </div>
        <div class="min-w-0 text-center">
          <p class="text-[11px] leading-snug sm:text-xs text-gray-500 dark:text-zinc-400 mb-1">
            資料紀錄筆數
          </p>
          <p class="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {{ summary.totalRecords }}
          </p>
        </div>
      </div>
    </BaseCard>

    <BaseCard v-if="hasDashboardData" class="space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] items-start md:items-center gap-3">
        <h3 class="font-bold text-lg">健身分析總覽（部位分組）</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full md:w-auto app-custom-form">
          <el-select v-model="selectedPart" class="w-full md:w-40">
            <el-option
              v-for="option in summaryPartOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
          <el-select v-model="selectedExerciseId" class="w-full md:w-45">
            <el-option
              v-for="option in summaryExerciseOptions"
              :key="String(option.value)"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
      </div>

      <BaseEmptyState
        v-if="filteredSummaryPartGroups.length === 0"
        icon="🗂️"
        title="目前篩選條件下沒有資料"
        description="請調整部位或動作篩選條件。"
      />

      <el-collapse v-else>
        <el-collapse-item
          v-for="partGroup in filteredSummaryPartGroups"
          :key="partGroup.partName"
          :name="partGroup.partName"
        >
          <template #title>
            <span class="pl-2">
              {{ partGroup.partName }}（{{ partGroup.exercises.length }} 個動作）
            </span>
          </template>
          <div class="space-y-3">
            <BaseCard
              v-for="exercise in partGroup.exercises"
              :key="`${partGroup.partName}-${exercise.exerciseId}`"
              :hoverable="false"
              class="space-y-2"
            >
              <div class="font-bold text-base">{{ exercise.exerciseName }}</div>
              <div
                v-if="exercise.dates.length === 0"
                class="text-sm text-gray-500 dark:text-zinc-400"
              >
                此動作目前沒有可顯示資料。
              </div>
              <div v-else class="overflow-x-auto">
                <table class="min-w-max w-full text-sm">
                  <thead>
                    <tr class="border-b border-gray-200 dark:border-zinc-700">
                      <th
                        class="text-left font-bold py-2 pr-4 sticky left-0 bg-white dark:bg-zinc-800"
                      >
                        日期
                      </th>
                      <th
                        v-for="date in exercise.dates"
                        :key="date"
                        class="text-left font-bold py-2 pr-4 whitespace-nowrap"
                      >
                        {{ date }}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="row in exercise.rows"
                      :key="row.metricLabel"
                      class="border-b border-gray-100 dark:border-zinc-700/60"
                    >
                      <td
                        class="py-2 pr-4 font-bold text-gray-700 dark:text-zinc-300 sticky left-0 bg-white dark:bg-zinc-800"
                      >
                        {{ row.metricLabel }}
                      </td>
                      <td
                        v-for="(value, index) in row.values"
                        :key="`${row.metricLabel}-${exercise.dates[index]}`"
                        class="py-2 pr-4 whitespace-nowrap"
                      >
                        {{ value ?? '-' }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </BaseCard>
          </div>
        </el-collapse-item>
      </el-collapse>
    </BaseCard>

    <BaseCard v-else>
      <BaseEmptyState
        icon="📊"
        title="目前沒有符合條件的分析資料"
        description="請調整日期範圍或篩選條件後再查詢。"
      />
    </BaseCard>
  </div>
</template>
