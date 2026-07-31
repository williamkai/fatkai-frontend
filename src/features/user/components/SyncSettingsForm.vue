<script setup lang="ts">
import { MODULE_NAME_MAP } from '@/core/constants'
import { SystemModuleCode } from '@/core/types'

/** v0 只有 body-metric 支援離線同步；之後 Note/Workout/DietLog 完成 pilot 後在這裡多加一列即可 */
const SYNCABLE_MODULES: SystemModuleCode[] = [SystemModuleCode.BODY_METRIC]

const syncSettingsStore = useSyncSettingsStore()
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
      <el-switch
        :model-value="syncSettingsStore.isSyncEnabled(moduleCode)"
        :aria-label="`${MODULE_NAME_MAP[moduleCode]}離線同步開關`"
        @update:model-value="(val) => syncSettingsStore.setSyncEnabled(moduleCode, Boolean(val))"
      />
    </div>
  </div>
</template>
