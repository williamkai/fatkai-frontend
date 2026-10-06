<script setup lang="ts">
import type { WeightTrendResponse } from '../../types'

const props = defineProps<{
  startDate: string
  endDate: string
  data: WeightTrendResponse | null
  isLoading: boolean
  hasPendingFilterChange: boolean
  hasData: boolean
  /** 已嘗試載入過（成功或失敗）；用來分辨「尚未查詢」與「查詢失敗」 */
  hasFetched: boolean
}>()

const emit = defineEmits<{
  (e: 'update:startDate', value: string): void
  (e: 'update:endDate', value: string): void
  (e: 'preset', days: number): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const latestWeek = computed(() => props.data?.weekly[props.data.weekly.length - 1] ?? null)
</script>

<template>
  <WeightTrendToolbar
    :start-date="startDate"
    :end-date="endDate"
    :loading="isLoading"
    @update:start-date="emit('update:startDate', $event)"
    @update:end-date="emit('update:endDate', $event)"
    @preset="emit('preset', $event)"
    @search="emit('search')"
    @reset="emit('reset')"
  />

  <p v-if="hasPendingFilterChange" class="text-base text-center text-amber-700 dark:text-amber-400">
    日期已變更，請按「套用篩選」更新分析
  </p>

  <div class="relative min-h-50">
    <BaseLoading :active="isLoading" text="計算體重趨勢中..." theme="indigo" />

    <BaseEmptyState
      v-if="!isLoading && !data && hasFetched"
      title="載入失敗"
      description="暫時無法取得體重趨勢，請稍後重試"
      action-label="重新載入"
      @action="emit('search')"
    />

    <div v-else-if="!isLoading && data" class="space-y-4">
      <BaseCard v-if="!hasData">
        <BaseEmptyState
          icon="⚖️"
          title="這段期間沒有體重紀錄"
          description="請先到體態紀錄新增體重，或調整日期區間。"
        />
      </BaseCard>

      <template v-else>
        <WeightTrendSummary :current="data.current" :latest-week="latestWeek" />
        <WeightTrendChart :daily="data.daily" />
        <WeightTrendWeeklyChart :weekly="data.weekly" />
        <WeightTrendGoalCard v-if="data.goal" :goal="data.goal" />
      </template>
    </div>
  </div>
</template>
