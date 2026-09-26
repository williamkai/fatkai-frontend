<script setup lang="ts">
/**
 * 起訖日期選擇器：隱形 el-date-picker 疊在日期標籤上，任一端變更時先夾齊反向區間再 emit。
 * `bordered=false` 供已有外框的工具列（週／月導覽與自訂區間共用同一個外框）嵌入。
 */
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { clampYmdRangeOnChange, type YmdDateRange } from '@/core/utils/date'

interface Props {
  startDate: string
  endDate: string
  startAriaLabel: string
  endAriaLabel: string
  startPlaceholder?: string
  endPlaceholder?: string
  /** 是否顯示虛線外框（預設 true） */
  bordered?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  startPlaceholder: '開始日期',
  endPlaceholder: '結束日期',
  bordered: true,
})

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
  /** 夾齊後的完整區間，供需要一次處理兩端的呼叫端（例如只觸發一次查詢） */
  (e: 'change', range: YmdDateRange): void
}>()

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const handleDateChange = (type: 'start' | 'end', value: string) => {
  const next = clampYmdRangeOnChange({ start: props.startDate, end: props.endDate }, type, value)
  emit('update:startDate', next.start)
  emit('update:endDate', next.end)
  emit('change', next)
}
</script>

<template>
  <div
    :class="
      bordered &&
      'mx-auto max-w-md bg-gray-50/50 dark:bg-zinc-900/30 rounded-[20px] p-1.5 border border-dashed border-gray-200 dark:border-zinc-700/50'
    "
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
            >{{ startDate || startPlaceholder }}</span
          >
        </div>
        <el-date-picker
          :aria-label="startAriaLabel"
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
            >{{ endDate || endPlaceholder }}</span
          >
        </div>
        <el-date-picker
          :aria-label="endAriaLabel"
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
</template>
