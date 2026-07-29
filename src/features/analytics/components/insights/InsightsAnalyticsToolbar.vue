<script setup lang="ts">
import { INSIGHTS_BODY_CLASS, INSIGHTS_MUTED_CLASS } from '../../constants/insightsTypography'

interface Props {
  startDate: string
  endDate: string
  loading?: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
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
        start-aria-label="綜合分析開始日期"
        end-aria-label="綜合分析結束日期"
        @update:start-date="emit('update:startDate', $event)"
        @update:end-date="emit('update:endDate', $event)"
      />
      <p :class="[INSIGHTS_MUTED_CLASS, 'text-center']">
        查詢區間最多 365 天；有效分析自第一筆體態紀錄日起算
      </p>
    </div>

    <div class="flex justify-center gap-2 pt-1">
      <el-button plain :disabled="loading" @click="emit('reset')">重設</el-button>
      <el-button type="primary" :loading="loading" @click="emit('search')">套用篩選</el-button>
    </div>
  </BaseCard>
</template>
