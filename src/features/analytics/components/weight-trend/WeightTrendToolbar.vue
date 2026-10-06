<script setup lang="ts">
import { INSIGHTS_BODY_CLASS, INSIGHTS_MUTED_CLASS } from '../../constants/insightsTypography'

const PRESET_DAYS: ReadonlyArray<{ days: number; label: string }> = [
  { days: 30, label: '近 30 天' },
  { days: 90, label: '近 90 天' },
  { days: 180, label: '近 180 天' },
  { days: 365, label: '近 1 年' },
]

defineProps<{
  startDate: string
  endDate: string
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
  (e: 'preset', days: number): void
  (e: 'search'): void
  (e: 'reset'): void
}>()
</script>

<template>
  <BaseCard class="space-y-4 app-custom-form">
    <div class="space-y-1 md:max-w-2xl md:mx-auto w-full">
      <p
        :class="[
          INSIGHTS_BODY_CLASS,
          'md:text-lg font-semibold text-gray-500 dark:text-zinc-400 text-center',
        ]"
      >
        日期區間
      </p>
      <BaseDateRangePicker
        :start-date="startDate"
        :end-date="endDate"
        start-aria-label="體重趨勢開始日期"
        end-aria-label="體重趨勢結束日期"
        @update:start-date="emit('update:startDate', $event)"
        @update:end-date="emit('update:endDate', $event)"
      />
      <p :class="[INSIGHTS_MUTED_CLASS, 'text-center']">
        查詢區間最多 365 天；趨勢會自動參考起日前 28 天的紀錄
      </p>
    </div>

    <div class="flex flex-wrap justify-center gap-2">
      <el-button
        v-for="preset in PRESET_DAYS"
        :key="preset.days"
        size="small"
        plain
        :disabled="loading"
        @click="emit('preset', preset.days)"
      >
        {{ preset.label }}
      </el-button>
    </div>

    <div class="flex justify-center gap-2 pt-1">
      <el-button plain :disabled="loading" @click="emit('reset')">重設</el-button>
      <el-button type="primary" :loading="loading" @click="emit('search')">套用篩選</el-button>
    </div>
  </BaseCard>
</template>
