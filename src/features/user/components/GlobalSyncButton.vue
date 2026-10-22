<script setup lang="ts">
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useGlobalSync } from '../composables/useGlobalSync'

// 全域「立即同步」：只在已安裝 PWA 且已登入顯示；停用條件比照 SyncSettingsForm 各模組按鈕
const { isPwaStandalone } = useIsPwaStandalone()
const { isOnline } = useOnlineStatus()
const authStore = useAuthStore()
const serverAvailabilityStore = useServerAvailabilityStore()
const { isSyncing, syncNow } = useGlobalSync()
</script>

<template>
  <div v-if="isPwaStandalone && authStore.isLoggedIn" class="flex items-center justify-between">
    <span class="text-sm font-bold text-gray-700 dark:text-gray-200">全部模組</span>
    <button
      type="button"
      data-test="sync-now-all"
      class="text-xs font-bold px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      :disabled="!serverAvailabilityStore.isServerAvailable || !isOnline || isSyncing"
      @click="syncNow()"
    >
      {{ isSyncing ? '同步中...' : '立即同步全部' }}
    </button>
  </div>
</template>
