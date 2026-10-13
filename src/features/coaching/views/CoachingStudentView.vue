<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import { useCoachingStudent } from '../composables/useCoachingStudent'

const route = useRoute()
const router = useRouter()
const {
  relationshipId,
  relationship,
  isLoading,
  loadFailed,
  canManage,
  studentName,
  fetchStudent,
} = useCoachingStudent(computed(() => route.params.relationshipId))

// 讀學員訓練紀錄需要教練 Module 與 WORKOUT_LOG；沒有 WORKOUT_LOG 的教練仍可安排課表
const authStore = useAuthStore()
const canReadLogs = computed(() => authStore.hasModule(SystemModuleCode.WORKOUT_LOG))
// 後端寫入每週課表與指定日期安排需要 FITNESS_COACHING 加 EXERCISE_LIB（選動作需要動作庫）
const canEditTraining = computed(() => authStore.hasModule(SystemModuleCode.EXERCISE_LIB))
const activeTab = ref<'logs' | 'program' | 'overrides'>(canReadLogs.value ? 'logs' : 'program')

const goBack = (): void => {
  void router.push('/coaching')
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="學員訓練管理"
      subtitle="COACHING"
      icon="/images/fitness-coaching/leadership.png"
      theme="orange"
      layout="center"
    />

    <div
      v-if="relationship && canManage"
      class="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-center dark:border-indigo-500/25 dark:bg-indigo-500/10"
      data-test="student-identity"
    >
      <p class="text-xs font-medium text-indigo-600 dark:text-indigo-300">目前管理的學員</p>
      <h2 class="mt-1 break-words text-lg font-bold text-gray-800 dark:text-white">
        {{ studentName }}
      </h2>
      <p class="mt-1 text-xs text-gray-500 dark:text-zinc-400">學員關係 #{{ relationship.id }}</p>
    </div>

    <div class="flex justify-center">
      <el-button size="small" round data-test="student-back" @click="goBack">
        <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>返回
      </el-button>
    </div>

    <div v-if="isLoading" class="relative min-h-40">
      <BaseLoading :active="true" text="讀取學員資料中…" theme="orange" />
    </div>
    <BaseEmptyState
      v-else-if="loadFailed"
      title="無法載入學員資料"
      description="請確認學員關係仍然有效，或重新載入再試一次。"
      action-label="重新載入"
      @action="fetchStudent"
    />
    <BaseEmptyState
      v-else-if="!canManage"
      title="無法管理這位學員"
      description="你必須是這段有效關係的教練，才能管理學員訓練。"
      action-label="返回學員名單"
      @action="goBack"
    />
    <template v-else>
      <el-tabs
        v-model="activeTab"
        stretch
        aria-label="學員訓練管理分頁"
        class="custom-tabs"
        data-test="student-tabs"
      >
        <el-tab-pane v-if="canReadLogs" label="訓練紀錄" name="logs" />
        <el-tab-pane label="每週課表" name="program" :disabled="!canEditTraining" />
        <el-tab-pane label="指定日期安排" name="overrides" :disabled="!canEditTraining" />
      </el-tabs>
      <p
        v-if="!canEditTraining"
        class="text-center text-xs text-gray-500 dark:text-gray-400"
        data-test="student-no-exercise-lib"
      >
        安排每週課表與指定日期需開通動作庫模組。
      </p>

      <StudentLogsPanel
        v-if="activeTab === 'logs' && relationshipId !== null"
        :key="`logs-${relationshipId}`"
        :relationship-id="relationshipId"
      />
      <StudentProgramPanel
        v-else-if="activeTab === 'program' && canEditTraining && relationshipId !== null"
        :key="`program-${relationshipId}`"
        :relationship-id="relationshipId"
      />
      <StudentOverridePanel
        v-else-if="activeTab === 'overrides' && canEditTraining && relationshipId !== null"
        :key="`overrides-${relationshipId}`"
        :relationship-id="relationshipId"
      />
    </template>
  </div>
</template>
