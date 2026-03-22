<script setup lang="ts">
import { dietLogAPI } from '../api'
import { MEAL_TYPE, MEAL_TYPE_LABEL, type DietLogItem, type MealType } from '../types'

// 1. 資料邏輯層
const { loading, logs, summary, selectedDate, fetchDietData, updateLog } = useDietLog()

// 2. UI 狀態控制
const isManagerVisible = ref(false)
// activeMealType 從數字改成 MealType 字串
const activeMealType = ref<MealType>(MEAL_TYPE.BREAKFAST)

// 3. 分組邏輯
// key 從數字改成 MealType 字串，結構更清楚
interface MealGroup {
  name: string
  items: DietLogItem[]
  icon: string
  color: string
}

const groupedLogs = computed<Record<MealType, MealGroup>>(() => {
  const groups: Record<MealType, MealGroup> = {
    [MEAL_TYPE.BREAKFAST]: {
      name: MEAL_TYPE_LABEL.breakfast,
      items: [],
      icon: '☕',
      color: 'bg-orange-400',
    },
    [MEAL_TYPE.LUNCH]: {
      name: MEAL_TYPE_LABEL.lunch,
      items: [],
      icon: '🍱',
      color: 'bg-green-500',
    },
    [MEAL_TYPE.DINNER]: {
      name: MEAL_TYPE_LABEL.dinner,
      items: [],
      icon: '🍽️',
      color: 'bg-indigo-500',
    },
    [MEAL_TYPE.SNACK]: { name: MEAL_TYPE_LABEL.snack, items: [], icon: '🍪', color: 'bg-pink-400' },
  }

  logs.value.forEach((log) => {
    // log.meal_type 現在是字串，直接當 key 使用
    const group = groups[log.meal_type]
    if (group) {
      group.items.push(log)
    }
  })
  return groups
})

// 4. 互動邏輯
// mealType 參數從 number 改成 MealType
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

    <DietLogSummary v-model="selectedDate" :summary="summary" :loading="loading" />

    <div class="relative min-h-[200px] space-y-6">
      <BaseLoading :active="loading" text="計算卡路里中..." theme="indigo" />

      <DietLogMealGroup
        v-for="(group, type) in groupedLogs"
        :key="type"
        :title="group.name"
        :items="group.items"
        :icon="group.icon"
        :color="group.color"
        :loading="loading"
        @add="openAddDialog(type as MealType)"
        @delete="handleDelete"
        @update="handleUpdate"
      />
    </div>

    <DietLogManager
      v-model:visible="isManagerVisible"
      :default-meal-type="activeMealType"
      :record-date="selectedDate"
      @success="fetchDietData"
    />
  </div>
</template>
