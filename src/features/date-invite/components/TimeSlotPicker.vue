<script setup lang="ts">
import { TIME_PERIOD_OPTIONS } from '../constants'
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

function startOfDay(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function endOfDay(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(23, 59, 59, 999)
  return copy
}

function disabledDate(date: Date): boolean {
  return (
    date < startOfDay(new Date(props.availableStartAt)) ||
    date > endOfDay(new Date(props.availableEndAt))
  )
}

function handleDatesChange(dates: string[] | null): void {
  const next = dates ?? []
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
