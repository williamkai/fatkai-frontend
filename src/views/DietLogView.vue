<script setup lang="ts">
import { ref, computed } from 'vue'
import { useDietLog } from '@/composables/useDietLog'
import { dietLogAPI, type DietLogItem } from '@/api/diet-log'
import { ElMessageBox, ElMessage } from 'element-plus'

// Components
import DietLogSummary from '@/components/DietLog/DietLogSummary.vue'
import DietLogMealGroup from '@/components/DietLog/DietLogMealGroup.vue'
import DietLogManager from '@/components/DietLog/DietLogManager.vue'
// Base Components
import PageHeader from '@/components/Base/PageHeader.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'

// 1. 資料邏輯層
const { loading, logs, summary, selectedDate, fetchDietData, updateLog } = useDietLog()

// 2. UI 狀態控制
const isManagerVisible = ref(false)
const activeMealType = ref(1)

// 3. 分組邏輯
interface GroupedLogs {
  [key: number]: { name: string; items: DietLogItem[]; icon: string; color: string }
}

const groupedLogs = computed<GroupedLogs>(() => {
  const groups: GroupedLogs = {
    1: { name: '早餐', items: [], icon: '☕', color: 'bg-orange-400' },
    2: { name: '午餐', items: [], icon: '🍱', color: 'bg-green-500' },
    3: { name: '晚餐', items: [], icon: '🍽️', color: 'bg-indigo-500' },
    4: { name: '點心', items: [], icon: '🍪', color: 'bg-pink-400' },
  }

  logs.value.forEach((log) => {
    const group = groups[log.meal_type]
    if (group) {
      group.items.push(log)
    }
  })
  return groups
})

// 4. 互動邏輯
const openAddDialog = (mealType: number) => {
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
        @add="openAddDialog(Number(type))"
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
