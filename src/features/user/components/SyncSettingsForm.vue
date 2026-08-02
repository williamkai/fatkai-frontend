<script setup lang="ts">
import type { Ref } from 'vue'

import { MODULE_NAME_MAP } from '@/core/constants'
import { SystemModuleCode } from '@/core/types'
import { useBodyMetricSync } from '@/features/body-metric/composables/useBodyMetricSync'
import { useDietLogSync } from '@/features/diet-log/composables/useDietLogSync'
import { useWorkoutLogSync } from '@/features/workout-log/composables/useWorkoutLogSync'
import { useFoodCatalogSync } from '@/features/food-library/composables/useFoodCatalogSync'
import { useExerciseCatalogSync } from '@/features/exercise-library/composables/useExerciseCatalogSync'
import { useFinanceAccessMode } from '@/features/finance/composables/useFinanceAccessMode'
import { backfillPushToServer } from '@/features/finance/offline/backfillPush'

/** 已完整接上本地優先讀寫的模組；開啟開關時各自 useXSync() 既有的
 * watch(shouldUseOnlinePath, ...) 會自動觸發 syncNow() 推送既有本機資料，不需要另外寫 backfill。
 * Finance 不放在這份清單——它是 Local-Only 模組，同步語意跟其他模組不同（見下方獨立區塊）。 */
const SYNCABLE_MODULES: SystemModuleCode[] = [
  SystemModuleCode.BODY_METRIC,
  SystemModuleCode.DIET_LOG,
  SystemModuleCode.WORKOUT_LOG,
  SystemModuleCode.FOOD_LIB,
  SystemModuleCode.EXERCISE_LIB,
]

// 只是要讓這幾個 sync composable 保持掛載，讓它們各自的 shouldUseOnlinePath watch 能生效；
// 這個表單本身不直接使用它們的回傳值。
useBodyMetricSync()
useDietLogSync()
useWorkoutLogSync()

// 食物庫／動作庫額外多提供手動「立即同步」按鈕（見下方 CATALOG_SYNC_MAP），所以要留住實例。
const foodSync = useFoodCatalogSync()
const exerciseSync = useExerciseCatalogSync()

const CATALOG_SYNC_MAP: Partial<
  Record<
    SystemModuleCode,
    { isSyncing: Ref<boolean>; isOnline: Ref<boolean>; syncNow: () => Promise<void> }
  >
> = {
  [SystemModuleCode.FOOD_LIB]: foodSync,
  [SystemModuleCode.EXERCISE_LIB]: exerciseSync,
}

const syncSettingsStore = useSyncSettingsStore()
const financeAccessMode = useFinanceAccessMode()
const isBackfilling = ref(false)

const handleFinanceSyncToggle = async (enabled: boolean): Promise<void> => {
  const wasLocalOnly = financeAccessMode.isLocalOnly.value
  financeAccessMode.setSyncEnabled(enabled)

  if (enabled && wasLocalOnly) {
    isBackfilling.value = true
    try {
      const result = await backfillPushToServer()
      if (result.failed > 0) {
        const pushedTotal =
          result.pushedAccounts +
          result.pushedCategories +
          result.pushedBudgets +
          result.pushedGoals +
          result.pushedTransactions
        ElMessage.warning(
          `已推送 ${pushedTotal} 筆，${result.failed} 筆失敗（稍後可重新整理頁面再試一次）`,
        )
      } else {
        ElMessage.success('本機記帳資料已同步到伺服器')
      }
    } finally {
      isBackfilling.value = false
    }
  }
}
</script>

<template>
  <div class="space-y-3">
    <p class="text-xs text-gray-400 dark:text-zinc-500">
      關閉後，該模組在離線建立的紀錄仍會保留在本機，但不會自動或手動同步到伺服器，直到重新開啟。
    </p>
    <div
      v-for="moduleCode in SYNCABLE_MODULES"
      :key="moduleCode"
      class="flex items-center justify-between rounded-xl border border-gray-100 dark:border-zinc-700/50 px-4 py-3"
    >
      <span class="text-sm font-bold text-gray-700 dark:text-gray-200">{{
        MODULE_NAME_MAP[moduleCode]
      }}</span>
      <div class="flex items-center gap-2">
        <button
          v-if="CATALOG_SYNC_MAP[moduleCode]"
          type="button"
          class="text-xs font-bold px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          :disabled="
            !syncSettingsStore.isSyncEnabled(moduleCode) ||
            !CATALOG_SYNC_MAP[moduleCode]!.isOnline.value ||
            CATALOG_SYNC_MAP[moduleCode]!.isSyncing.value
          "
          @click="CATALOG_SYNC_MAP[moduleCode]!.syncNow()"
        >
          {{ CATALOG_SYNC_MAP[moduleCode]!.isSyncing.value ? '同步中...' : '立即同步' }}
        </button>
        <el-switch
          :model-value="syncSettingsStore.isSyncEnabled(moduleCode)"
          :aria-label="`${MODULE_NAME_MAP[moduleCode]}離線同步開關`"
          @update:model-value="(val) => syncSettingsStore.setSyncEnabled(moduleCode, Boolean(val))"
        />
      </div>
    </div>

    <div class="rounded-xl border border-gray-100 dark:border-zinc-700/50 px-4 py-3 space-y-2">
      <div class="flex items-center justify-between">
        <div>
          <span class="text-sm font-bold text-gray-700 dark:text-gray-200">記帳理財</span>
          <p class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
            預設只存在本機，不會上傳伺服器。開啟後才會同步，且既有本機資料會整批推送一次。
          </p>
        </div>
        <el-switch
          :model-value="financeAccessMode.isSyncEnabled.value"
          :disabled="!financeAccessMode.hasModulePermission.value || isBackfilling"
          aria-label="記帳理財同步開關"
          @update:model-value="(val) => handleFinanceSyncToggle(Boolean(val))"
        />
      </div>
      <p
        v-if="!financeAccessMode.hasModulePermission.value"
        class="text-xs text-amber-600 dark:text-amber-400"
      >
        需先申請「記帳理財模組」權限才能開啟同步；沒有權限一樣可以離線使用，資料只留在這台裝置。
      </p>
      <p v-else-if="isBackfilling" class="text-xs text-blue-600 dark:text-blue-400">
        同步中，正在推送本機資料…
      </p>
    </div>
  </div>
</template>
