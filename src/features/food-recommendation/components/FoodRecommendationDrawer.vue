<script setup lang="ts">
import type {
  BatchCreateDietLogData,
  DailyDietDashboard,
  MealType,
} from '@/features/diet-log/types'

defineProps<{
  visible: boolean
  mealType: MealType
  mealLabel: string
  recordDate: string
  dashboard: DailyDietDashboard | null
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'saved'): void
}>()
</script>

<template>
  <el-drawer
    :model-value="visible"
    title="幫我推薦"
    size="100%"
    class="md:w-125! rounded-l-2xl! no-header-drawer bg-gray-50! dark:bg-zinc-950!"
    :with-header="false"
    destroy-on-close
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <FoodRecommendationPanel
      :meal-type="mealType"
      :meal-label="mealLabel"
      :record-date="recordDate"
      :dashboard="dashboard"
      :create-batch-log="createBatchLog"
      @close="emit('update:visible', false)"
      @saved="emit('saved')"
    />
  </el-drawer>
</template>

<style scoped>
:deep(.el-drawer__body) {
  padding: 0;
}
</style>
