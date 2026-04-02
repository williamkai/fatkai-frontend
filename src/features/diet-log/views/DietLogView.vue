<script setup lang="ts">
import { dietLogAPI } from '../api'
import { MEAL_TYPE, MEAL_TYPE_LABEL, type MealType } from '../types'

const { loading, dashboard, selectedDate, fetchDietData, updateLog } = useDietLog()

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
  breakfast: { icon: '☕', color: 'bg-orange-400' },
  lunch: { icon: '🍱', color: 'bg-green-500' },
  dinner: { icon: '🍽️', color: 'bg-indigo-500' },
  snack: { icon: '🍪', color: 'bg-pink-400' },
}

const openAddDialog = (mealType: MealType) => {
  activeMealType.value = mealType
  isManagerVisible.value = true
}

const handleDelete = async (id: number) => {
  try {
    await ElMessageBox.confirm('確定要刪除這筆紀錄嗎？數值將被扣除。', '刪除確認', {
      confirmButtonText: '刪除',
      cancelButtonText: '取消',
      type: 'warning',
      center: true,
    })

    await dietLogAPI.delete(id)
    ElMessage.success('已刪除紀錄')
    await fetchDietData()
  } catch (error) {
    if (error !== 'cancel') console.error(error)
  }
}

const handleUpdate = async (id: number, servingCount: number) => {
  await updateLog(id, { serving_count: servingCount })
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <PageHeader
      title="飲食紀錄"
      subtitle="WE ARE WHAT WE EAT"
      icon="🥑"
      theme="indigo"
      layout="center"
    />

    <DietLogSummary v-model="selectedDate" :dashboard="dashboard" :loading="loading" />
    <DietLogChart :dashboard="dashboard" />
    <div class="relative min-h-[200px] space-y-6">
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
        @delete="handleDelete"
        @update="handleUpdate"
      />
    </div>

    <DietLogManager
      v-show="isManagerVisible"
      v-model:visible="isManagerVisible"
      :default-meal-type="activeMealType"
      :record-date="selectedDate"
      @success="fetchDietData"
    />
  </div>
</template>
