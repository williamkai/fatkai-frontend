<script setup lang="ts">
import { formatDateLocal, toTpeCalendarDateYmd } from '@/core/utils/date'
import { MAX_SELECTED_TIME_SLOTS, TIME_PERIOD_OPTIONS } from '../constants'
import type { DateInviteTimePeriod, TimeSlot } from '../types'

const props = defineProps<{
  modelValue: TimeSlot[]
  availableStartAt: string
  availableEndAt: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: TimeSlot[]): void
}>()

const selectedDates = computed<string[]>(() =>
  [...new Set(props.modelValue.map((slot) => slot.date))].sort(),
)

function disabledDate(date: Date): boolean {
  const startYmd = toTpeCalendarDateYmd(props.availableStartAt)
  const endYmd = toTpeCalendarDateYmd(props.availableEndAt)
  const selectedYmd = formatDateLocal(date)
  return !startYmd || !endYmd || selectedYmd < startYmd || selectedYmd > endYmd
}

function handleDatesChange(dates: string[] | null): void {
  let next = dates ?? []
  // 後端 selected_time_slots 最多 10 筆；超過就留住前面已選的並提示，避免送出時才被 422 拒絕
  if (next.length > MAX_SELECTED_TIME_SLOTS) {
    next = next.slice(0, MAX_SELECTED_TIME_SLOTS)
    ElMessage.warning(`最多只能選 ${MAX_SELECTED_TIME_SLOTS} 個日期`)
  }
  const updated: TimeSlot[] = next.map((date) => {
    const existing = props.modelValue.find((slot) => slot.date === date)
    return existing ?? { date, period: 'full_day' }
  })
  emit('update:modelValue', updated)
}

function updatePeriod(date: string, period: DateInviteTimePeriod): void {
  emit(
    'update:modelValue',
    props.modelValue.map((slot) => (slot.date === date ? { ...slot, period } : slot)),
  )
}
</script>

<template>
  <div class="space-y-3">
    <el-date-picker
      :model-value="selectedDates"
      type="dates"
      placeholder="選擇一或多個可行的日期"
      format="YYYY-MM-DD"
      value-format="YYYY-MM-DD"
      :disabled-date="disabledDate"
      class="w-full!"
      @update:model-value="handleDatesChange"
    />

    <div
      v-for="date in selectedDates"
      :key="date"
      class="flex flex-wrap items-center gap-3 border border-gray-200 dark:border-zinc-700 rounded-xl p-3"
    >
      <span class="font-bold text-sm">{{ date }}</span>
      <el-radio-group
        :model-value="modelValue.find((slot) => slot.date === date)?.period"
        size="small"
        @update:model-value="(val) => updatePeriod(date, val as DateInviteTimePeriod)"
      >
        <el-radio-button v-for="opt in TIME_PERIOD_OPTIONS" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </el-radio-button>
      </el-radio-group>
    </div>
  </div>
</template>
