<script setup lang="ts">
import { MEAL_TYPE, MEAL_TYPE_LABEL, type MealType } from '../types'

const { loading, dashboard, selectedDate, fetchDietData, updateLog, deleteLog, createBatchLog } =
  useDietLog()
const isManagerVisible = ref(false)
const activeMealType = ref<MealType>(MEAL_TYPE.BREAKFAST)
const MEAL_ORDER: MealType[] = [
  MEAL_TYPE.BREAKFAST,
  MEAL_TYPE.LUNCH,
  MEAL_TYPE.DINNER,
  MEAL_TYPE.SNACK,
]

const mealGroups = computed(() => {
  const groupMap = new Map(dashboard.value?.meal_groups.map((g) => [g.meal_type, g]) ?? [])

  return MEAL_ORDER.map((mealType) => ({
    meal_type: mealType,
    meal_type_label: MEAL_TYPE_LABEL[mealType],
    total_calories: groupMap.get(mealType)?.total_calories ?? 0,
    logs: groupMap.get(mealType)?.logs ?? [],
  }))
})
const MEAL_UI: Record<string, { icon: string; color: string }> = {
  breakfast: { icon: '/images/diet/breakfast-1.png', color: 'bg-orange-300' },
  lunch: { icon: '/images/diet/lunch-bento.png', color: 'bg-green-300' },
  dinner: { icon: '/images/diet/steak.png', color: 'bg-indigo-300' },
  snack: { icon: '/images/diet/snack-3.png', color: 'bg-pink-300' },
}

const openAddDialog = (mealType: MealType) => {
  activeMealType.value = mealType
  isManagerVisible.value = true
}

const handleUpdate = async (id: number, servingCount: number) => {
  await updateLog(id, { serving_count: servingCount })
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="飲食紀錄"
      subtitle="WE ARE WHAT WE EAT"
      icon="/images/diet/bento.png"
      theme="blue"
      layout="center"
    />

    <DietLogSummary v-model="selectedDate" :dashboard="dashboard" :loading="loading" />
    <DietLogChart :dashboard="dashboard" />
    <div class="relative min-h-50 space-y-6">
      <BaseLoading :active="loading" text="計算卡路里中..." theme="indigo" />

      <DietLogMealGroup
        v-for="group in mealGroups"
        :key="group.meal_type"
        :title="group.meal_type_label"
        :items="group.logs"
        :icon="MEAL_UI[group.meal_type]?.icon ?? '🍴'"
        :color="MEAL_UI[group.meal_type]?.color ?? 'bg-gray-400'"
        :loading="loading"
        @add="openAddDialog(group.meal_type as MealType)"
        @delete="deleteLog"
        @update="handleUpdate"
      />
    </div>

    <DietLogManager
      v-model:visible="isManagerVisible"
      :default-meal-type="activeMealType"
      :record-date="selectedDate"
      :create-batch-log="createBatchLog"
      @success="fetchDietData"
    />
  </div>
</template>
