<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'

const route = useRoute()
const router = useRouter()
const relationshipId = Number(route.params.relationshipId)

// 讀學員訓練紀錄需要教練 Module 與 WORKOUT_LOG；沒有 WORKOUT_LOG 的教練仍可安排課表
const canReadLogs = useAuthStore().hasModule(SystemModuleCode.WORKOUT_LOG)
const activeTab = ref<'logs' | 'program' | 'overrides'>(canReadLogs ? 'logs' : 'program')

const goBack = (): void => {
  void router.push('/coaching')
}
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="學員指導"
      subtitle="COACHING"
      icon="/images/workout-log/WorkoutLog.png"
      theme="orange"
      layout="center"
    />

    <el-button size="small" round data-test="student-back" @click="goBack">
      <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>返回
    </el-button>

    <el-tabs v-model="activeTab" data-test="student-tabs">
      <el-tab-pane v-if="canReadLogs" label="訓練紀錄" name="logs" />
      <el-tab-pane label="週期計畫" name="program" />
      <el-tab-pane label="特別安排" name="overrides" />
    </el-tabs>

    <StudentLogsPanel v-if="activeTab === 'logs'" :relationship-id="relationshipId" />
    <StudentProgramPanel v-else-if="activeTab === 'program'" :relationship-id="relationshipId" />
    <StudentOverridePanel v-else :relationship-id="relationshipId" />
  </div>
</template>
