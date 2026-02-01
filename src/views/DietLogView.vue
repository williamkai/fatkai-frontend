<script setup lang="ts">
/**
 * src/views/DietLogView.vue
 * 職責：飲食紀錄的主頁面 (Container)
 * 說明：
 * 1. 負責呼叫 useDietLog 取得資料
 * 2. 負責組裝 DietLogSummary (頂部) 和 DietLogMealGroup (列表)
 * 3. 處理「刪除」與「新增」的業務邏輯
 */
import { ref, computed } from 'vue'
import { useDietLog } from '@/composables/useDietLog'
import { dietLogAPI, type DietLogItem } from '@/api/diet-log'
import { ElMessageBox, ElMessage } from 'element-plus'

// 引入拆分後的元件
import DietLogSummary from '@/components/DietLog/DietLogSummary.vue'
import DietLogMealGroup from '@/components/DietLog/DietLogMealGroup.vue'
import DietLogManager from '@/components/DietLog/DietLogManager.vue'

// 1. 資料邏輯層
const { loading, logs, summary, selectedDate, fetchDietData, updateLog } = useDietLog()

// 2. UI 狀態控制
const isManagerVisible = ref(false)
const activeMealType = ref(1)

// 3. 分組邏輯 (ViewModel)
// 將扁平的 logs 陣列轉換為按餐別分組的物件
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

// 4. 互動邏輯 (Handler)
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
      customClass: '!rounded-2xl !w-[90%] md:!w-[400px]'
    })

    await dietLogAPI.delete(id)
    ElMessage.success('已刪除紀錄')
    await fetchDietData() // 重新抓資料
  } catch (error) {
    if (error !== 'cancel') console.error(error)
  }
}
// 新增 handleUpdate
const handleUpdate = async (id: number, servingCount: number) => {
  await updateLog(id, { serving_count: servingCount })
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">

    <DietLogSummary
      v-model="selectedDate"
      :summary="summary"
      :loading="loading"
    />

    <div :class="{ 'opacity-60 pointer-events-none': loading }" class="space-y-6 transition-opacity duration-300">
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
