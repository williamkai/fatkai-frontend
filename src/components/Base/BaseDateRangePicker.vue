<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { clampYmdRangeOnChange } from '@/core/utils/date'

interface Props {
  startDate: string
  endDate: string
  startAriaLabel: string
  endAriaLabel: string
  startPlaceholder?: string
  endPlaceholder?: string
}

const props = withDefaults(defineProps<Props>(), {
  startPlaceholder: '開始日期',
  endPlaceholder: '結束日期',
})

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
}>()

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const handleDateChange = (type: 'start' | 'end', value: string) => {
  const next = clampYmdRangeOnChange({ start: props.startDate, end: props.endDate }, type, value)
  emit('update:startDate', next.start)
  emit('update:endDate', next.end)
}
</script>

<template>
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
