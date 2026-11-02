<script setup lang="ts">
import { formatDateLocal } from '@/core/utils/date'

import { MEAL_SESSION_STATUS_OPTIONS, MEAL_TYPE_OPTIONS } from '../constants/mealSession'
import type { MealSessionStatus, MealType } from '../types'

const props = defineProps<{
  startDate?: string
  endDate?: string
  status: MealSessionStatus | null
  mealType: MealType | null
  order: 'asc' | 'desc'
}>()

const emit = defineEmits<{
  (e: 'update:startDate', value: string | undefined): void
  (e: 'update:endDate', value: string | undefined): void
  (e: 'update:status', value: MealSessionStatus | null): void
  (e: 'update:mealType', value: MealType | null): void
  (e: 'update:order', value: 'asc' | 'desc'): void
  (e: 'search'): void
}>()

const inDateBounds = (ymd: string): boolean => ymd >= '2000-01-01' && ymd <= '2100-12-31'
const disableStart = (date: Date): boolean => {
  const ymd = formatDateLocal(date)
  return !inDateBounds(ymd) || !!(props.endDate && ymd > props.endDate)
}
const disableEnd = (date: Date): boolean => {
  const ymd = formatDateLocal(date)
  return !inDateBounds(ymd) || !!(props.startDate && ymd < props.startDate)
}
const onStartChange = (value: string | null): void => {
  if (value && (!inDateBounds(value) || (props.endDate && value > props.endDate))) return
  emit('update:startDate', value || undefined)
  emit('search')
}
const onEndChange = (value: string | null): void => {
  if (value && (!inDateBounds(value) || (props.startDate && value < props.startDate))) return
  emit('update:endDate', value || undefined)
  emit('search')
}
const onStatusChange = (value: MealSessionStatus | ''): void => {
  emit('update:status', value || null)
  emit('search')
}
const onMealTypeChange = (value: MealType | ''): void => {
  emit('update:mealType', value || null)
  emit('search')
}
const onOrderChange = (value: 'asc' | 'desc'): void => {
  emit('update:order', value)
  emit('search')
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <el-date-picker
      :model-value="startDate"
      type="date"
      value-format="YYYY-MM-DD"
      placeholder="開始日"
      aria-label="開始日"
      :disabled-date="disableStart"
      @update:model-value="onStartChange"
    />
    <span>至</span>
    <el-date-picker
      :model-value="endDate"
      type="date"
      value-format="YYYY-MM-DD"
      placeholder="結束日"
      aria-label="結束日"
      :disabled-date="disableEnd"
      @update:model-value="onEndChange"
    />
    <el-select
      :model-value="status ?? ''"
      aria-label="依狀態篩選"
      placeholder="全部狀態"
      class="!w-32"
      @change="onStatusChange"
    >
      <el-option label="全部狀態" value="" />
      <el-option
        v-for="option in MEAL_SESSION_STATUS_OPTIONS"
        :key="option.value"
        :label="option.label"
        :value="option.value"
      />
    </el-select>
    <el-select
      :model-value="mealType ?? ''"
      aria-label="依餐別篩選"
      placeholder="全部餐別"
      class="!w-32"
      @change="onMealTypeChange"
    >
      <el-option label="全部餐別" value="" />
      <el-option
        v-for="option in MEAL_TYPE_OPTIONS"
        :key="option.value"
        :label="option.label"
        :value="option.value"
      />
    </el-select>
    <el-select :model-value="order" aria-label="排序方向" class="!w-24" @change="onOrderChange">
      <el-option label="遞增" value="asc" />
      <el-option label="遞減" value="desc" />
    </el-select>
    <el-button @click="emit('search')">重新整理</el-button>
  </div>
</template>
