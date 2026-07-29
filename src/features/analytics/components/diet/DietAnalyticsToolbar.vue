<script setup lang="ts">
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
      <p class="text-sm md:text-base font-semibold text-gray-500 dark:text-zinc-400 text-center">
        日期區間
      </p>
      <BaseDateRangePicker
        :start-date="startDate"
        :end-date="endDate"
        start-aria-label="飲食分析開始日期"
        end-aria-label="飲食分析結束日期"
        @update:start-date="emit('update:startDate', $event)"
        @update:end-date="emit('update:endDate', $event)"
      />
      <p class="text-xs text-center text-gray-400 dark:text-zinc-500">
        查詢區間最多 365 天，可跨年
      </p>
    </div>

    <div class="flex justify-center gap-2 pt-1">
      <el-button plain :disabled="loading" @click="emit('reset')">重設</el-button>
      <el-button type="primary" :loading="loading" @click="emit('search')">套用篩選</el-button>
    </div>
  </BaseCard>
</template>
