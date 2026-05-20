<script setup lang="ts">
interface Props {
  startDate: string
  endDate: string
  loading?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

import { INSIGHTS_BODY_CLASS, INSIGHTS_MUTED_CLASS } from '../../constants/insights-typography'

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
      <div class="flex items-center justify-center gap-2">
        <el-date-picker
          :model-value="startDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="開始日期"
          class="w-42 md:w-56"
          @update:model-value="handleDateChange('start', String($event ?? ''))"
        />
        <span
          :class="[
            'shrink-0 text-center font-bold text-gray-400 dark:text-zinc-500',
            INSIGHTS_BODY_CLASS,
          ]"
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
