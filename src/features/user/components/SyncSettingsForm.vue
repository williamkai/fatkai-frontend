<script setup lang="ts">
import type { Ref } from 'vue'

import { MODULE_NAME_MAP } from '@/config/modules'
import { LOCAL_ONLY_NOTICE_ITEMS, LOCAL_ONLY_NOTICE_TITLE } from '@/config/localOnlyNotice'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import {
  checkPersistentStorage,
  requestPersistentStorage,
  usePersistentStorageStatus,
} from '@/offline/storage/persistentStorage'
import { summarizeUnsyncedLocalData } from '@/offline/storage/localMirrorOwnership'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useBodyMetricSync } from '@/features/body-metric/composables/useBodyMetricSync'
import { useDietLogSync } from '@/features/diet-log/composables/useDietLogSync'
import { useWorkoutLogSync } from '@/features/workout-log/composables/useWorkoutLogSync'
import { useFinanceAccessMode } from '@/features/finance/composables/useFinanceAccessMode'
import { useFinanceAccountSync } from '@/features/finance/composables/useFinanceAccountSync'
import { useFinanceCategorySync } from '@/features/finance/composables/useFinanceCategorySync'
import { useFinanceBudgetSync } from '@/features/finance/composables/useFinanceBudgetSync'
import { useFinanceGoalSync } from '@/features/finance/composables/useFinanceGoalSync'
import { useFinanceTransactionSync } from '@/features/finance/composables/useFinanceTransactionSync'
import { useFinanceManualSync } from '@/features/finance/composables/useFinanceManualSync'
import { useGlobalSync } from '../composables/useGlobalSync'
import GlobalSyncButton from './GlobalSyncButton.vue'

/** 已完整接上本地優先讀寫的模組。背景自動同步（App 啟動／斷線恢復時 push + 有更新才 pull）
 * 統一由 syncOrchestrator.ts 負責，開關開啟只代表「允許同步」，不會在這個表單掛載時自動觸發。
 * 每個模組都提供手動「立即同步」按鈕（見下方 MANUAL_SYNC_MAP），開關切回開啟時使用者可以馬上按
 * 一次把既有本機資料推上去，不用等下次 App 啟動／斷線恢復。
 * Finance 不放在這份清單——它是 Local-Only 模組，同步語意跟其他模組不同（見下方獨立區塊）。 */
const SYNCABLE_MODULES: SystemModuleCode[] = [
  SystemModuleCode.BODY_METRIC,
  SystemModuleCode.DIET_LOG,
  SystemModuleCode.WORKOUT_LOG,
]

const bodyMetricSync = useBodyMetricSync()
const dietLogSync = useDietLogSync()
const workoutLogSync = useWorkoutLogSync()

const MANUAL_SYNC_MAP: Partial<
  Record<
    SystemModuleCode,
    { isSyncing: Ref<boolean>; isOnline: Ref<boolean>; syncNow: () => Promise<void> }
  >
> = {
  [SystemModuleCode.BODY_METRIC]: bodyMetricSync,
  [SystemModuleCode.DIET_LOG]: dietLogSync,
  [SystemModuleCode.WORKOUT_LOG]: workoutLogSync,
}

const { isPwaStandalone } = useIsPwaStandalone()
const { syncNow: syncAllModulesNow } = useGlobalSync()

// S10：Local-Only／尚未同步的資料只存在這台裝置；沒有取得持久儲存時，瀏覽器可能在空間不足時整批清掉
const persistentStorageStatus = usePersistentStorageStatus()
const unsyncedLocalCount = ref(0)
const showPersistentStorageWarning = computed(
  () => persistentStorageStatus.value === 'not-persisted' && unsyncedLocalCount.value > 0,
)
const refreshPersistentStorageState = async (): Promise<void> => {
  unsyncedLocalCount.value = (await summarizeUnsyncedLocalData()).total
  await checkPersistentStorage()
}
const handleRequestPersistentStorage = async (): Promise<void> => {
  await requestPersistentStorage()
}
onMounted(() => {
  if (!isPwaStandalone.value) return
  void refreshPersistentStorageState().catch((error) => {
    console.warn('[SyncSettingsForm] 無法檢查持久儲存狀態', error)
  })
})
const authStore = useAuthStore()
const syncSettingsStore = useSyncSettingsStore()
const serverAvailabilityStore = useServerAvailabilityStore()
// 由關閉切為開啟時立即同步一次（結果訊息由 useGlobalSync 負責）；關閉方向不觸發。Finance 有自己的回填流程，不走這裡。
const handleModuleSyncToggle = (moduleCode: SystemModuleCode, enabled: boolean): void => {
  const wasEnabled = syncSettingsStore.isSyncEnabled(moduleCode)
  syncSettingsStore.setSyncEnabled(moduleCode, enabled)
  // rerunIfBusy：進行中的那一輪可能已跳過此模組，需另外完整再跑一輪
  if (enabled && !wasEnabled) void syncAllModulesNow({ rerunIfBusy: true })
}
// 沒有模組權限時同步入口一律停用（撤權後同步偏好仍可能是開啟；執行層另有閘門，這裡只是不誤導使用者）
const hasPermission = (moduleCode: SystemModuleCode): boolean => authStore.hasModule(moduleCode)
const financeAccessMode = useFinanceAccessMode()
// Finance 底下 5 個子項目（帳戶/分類/預算/目標/交易）都已接上背景 push/pull 骨架。
// 手動同步透過 aggregate composable 只 push 一次，再依 FK 順序 pull 各資源。
const financeAccountSync = useFinanceAccountSync()
const financeCategorySync = useFinanceCategorySync()
const financeBudgetSync = useFinanceBudgetSync()
const financeGoalSync = useFinanceGoalSync()
const financeTransactionSync = useFinanceTransactionSync()
const financeSyncEntries = [
  financeAccountSync,
  financeCategorySync,
  financeBudgetSync,
  financeGoalSync,
  financeTransactionSync,
]
const { isSyncing: isFinanceSyncing, syncNow: handleFinanceSyncNow } = useFinanceManualSync(
  financeSyncEntries,
  computed(
    () => financeAccessMode.isSyncEnabled.value && financeAccessMode.hasModulePermission.value,
  ),
)
</script>

<template>
  <div class="space-y-3">
    <p v-if="!isPwaStandalone" class="text-xs text-gray-400 dark:text-zinc-500">
      目前是在一般瀏覽器分頁開啟，所有模組一律走線上同步，沒有可切換的本機模式——本機儲存只有安裝為
      PWA（加入主畫面）後才提供。
    </p>
    <template v-else>
      <p class="text-xs text-gray-400 dark:text-zinc-500">
        關閉後，該模組在離線建立的紀錄仍會保留在本機，但不會自動或手動同步到伺服器，直到重新開啟。
      </p>
      <details data-test="local-only-notice" class="text-xs text-gray-500 dark:text-zinc-400">
        <summary class="cursor-pointer font-bold">{{ LOCAL_ONLY_NOTICE_TITLE }}</summary>
        <ul class="mt-1 list-disc space-y-0.5 pl-5">
          <li v-for="item in LOCAL_ONLY_NOTICE_ITEMS" :key="item">{{ item }}</li>
        </ul>
      </details>
      <p
        v-if="!serverAvailabilityStore.isServerAvailable"
        class="text-xs text-amber-600 dark:text-amber-400"
      >
        目前連不上伺服器，「立即同步」暫時停用；恢復連線後會自動重試同步。
      </p>
      <div
        v-if="showPersistentStorageWarning"
        data-test="persistent-storage-warning"
        class="rounded-xl border border-amber-200 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-900/10 px-4 py-3 space-y-2"
      >
        <p class="text-xs text-amber-700 dark:text-amber-300">
          這台裝置上有 {{ unsyncedLocalCount }}
          筆尚未同步或僅存在本機的資料（例如記帳理財），但瀏覽器尚未允許「持久儲存」：裝置空間不足時，
          瀏覽器可能直接清除這些資料，且無法復原。
        </p>
        <button
          type="button"
          data-test="request-persistent-storage"
          class="text-xs font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100 transition-colors"
          @click="handleRequestPersistentStorage()"
        >
          要求持久儲存
        </button>
      </div>
      <GlobalSyncButton />
      <ul class="space-y-3">
        <li
          v-for="moduleCode in SYNCABLE_MODULES"
          :key="moduleCode"
          class="flex items-center justify-between rounded-xl border border-gray-100 dark:border-zinc-700/50 px-4 py-3"
        >
          <div>
            <span class="text-sm font-bold text-gray-700 dark:text-gray-200">{{
              MODULE_NAME_MAP[moduleCode]
            }}</span>
            <p
              v-if="!hasPermission(moduleCode)"
              class="mt-0.5 text-xs text-amber-600 dark:text-amber-400"
            >
              沒有此模組權限，資料只留在這台裝置，不會同步。
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              v-if="MANUAL_SYNC_MAP[moduleCode]"
              type="button"
              :data-test="`sync-now-${moduleCode}`"
              class="text-xs font-bold px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              :disabled="
                !hasPermission(moduleCode) ||
                !syncSettingsStore.isSyncEnabled(moduleCode) ||
                !serverAvailabilityStore.isServerAvailable ||
                !MANUAL_SYNC_MAP[moduleCode]!.isOnline.value ||
                MANUAL_SYNC_MAP[moduleCode]!.isSyncing.value
              "
              @click="MANUAL_SYNC_MAP[moduleCode]!.syncNow()"
            >
              {{ MANUAL_SYNC_MAP[moduleCode]!.isSyncing.value ? '同步中...' : '立即同步' }}
            </button>
            <el-switch
              :model-value="syncSettingsStore.isSyncEnabled(moduleCode)"
              :disabled="!hasPermission(moduleCode)"
              :aria-label="`${MODULE_NAME_MAP[moduleCode]}離線同步開關`"
              @update:model-value="(val) => handleModuleSyncToggle(moduleCode, Boolean(val))"
            />
          </div>
        </li>
      </ul>

      <div class="rounded-xl border border-gray-100 dark:border-zinc-700/50 px-4 py-3 space-y-2">
        <div class="flex items-center justify-between">
          <div>
            <span class="text-sm font-bold text-gray-700 dark:text-gray-200">記帳理財</span>
            <p class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
              預設只存在本機，不會上傳伺服器。開啟後才會同步，且既有本機資料會整批推送一次。
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              v-if="
                financeAccessMode.isSyncEnabled.value && financeAccessMode.hasModulePermission.value
              "
              type="button"
              data-test="sync-now-finance"
              class="text-xs font-bold px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              :disabled="
                !serverAvailabilityStore.isServerAvailable ||
                !financeAccountSync.isOnline.value ||
                isFinanceSyncing
              "
              @click="handleFinanceSyncNow()"
            >
              {{ isFinanceSyncing ? '同步中...' : '立即同步' }}
            </button>
            <el-switch
              :model-value="financeAccessMode.isSyncEnabled.value"
              :disabled="
                !financeAccessMode.hasModulePermission.value ||
                financeAccessMode.isBackfilling.value
              "
              aria-label="記帳理財同步開關"
              @update:model-value="(val) => financeAccessMode.toggleSyncWithBackfill(Boolean(val))"
            />
          </div>
        </div>
        <p
          v-if="!financeAccessMode.hasModulePermission.value"
          class="text-xs text-amber-600 dark:text-amber-400"
        >
          需先申請「記帳理財模組」權限才能開啟同步；沒有權限一樣可以離線使用，資料只留在這台裝置。
        </p>
        <p
          v-else-if="financeAccessMode.isBackfilling.value"
          class="text-xs text-blue-600 dark:text-blue-400"
        >
          同步中，正在推送本機資料…
        </p>
      </div>
    </template>
  </div>
</template>
