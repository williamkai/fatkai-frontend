<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { clampYmdRangeOnChange } from '@/core/utils/date'
import { INSIGHTS_BODY_CLASS, INSIGHTS_MUTED_CLASS } from '../../constants/insightsTypography'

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

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const handleDateChange = (type: 'start' | 'end', value: string) => {
  const next = clampYmdRangeOnChange({ start: props.startDate, end: props.endDate }, type, value)
  emit('update:startDate', next.start)
  emit('update:endDate', next.end)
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
      <div
        class="mx-auto max-w-md bg-gray-50/50 dark:bg-zinc-900/30 rounded-[20px] p-1.5 border border-dashed border-gray-200 dark:border-zinc-700/50"
      >
        <div class="flex items-center gap-2 p-1">
          <div class="relative flex-1 group h-10">
            <div
              aria-hidden="true"
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
            >
              <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
              <span
                class="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                >{{ startDate || '開始日期' }}</span
              >
            </div>
            <el-date-picker
              aria-label="綜合分析開始日期"
              :model-value="startDate || undefined"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleDateChange('start', String($event ?? ''))"
            />
          </div>

          <div class="text-gray-300 font-bold">~</div>

          <div class="relative flex-1 group h-10">
            <div
              aria-hidden="true"
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
            >
              <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
              <span
                class="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                >{{ endDate || '結束日期' }}</span
              >
            </div>
            <el-date-picker
              aria-label="綜合分析結束日期"
              :model-value="endDate || undefined"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleDateChange('end', String($event ?? ''))"
            />
          </div>
        </div>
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
