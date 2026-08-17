<script setup lang="ts">
import { usePushNotifications } from '../composables/usePushNotifications'

const { isSupported, isSubscribed, isLoading, permission, enable, disable } = usePushNotifications()

const handleToggle = (val: string | number | boolean): void => {
  if (val) {
    void enable()
  } else {
    void disable()
  }
}
</script>

<template>
  <div class="space-y-3">
    <p v-if="!isSupported" class="text-xs text-gray-400 dark:text-zinc-500">
      此瀏覽器不支援推播通知（Web Push），請改用 Chrome、Edge、Firefox 或已加入主畫面的 Safari PWA。
    </p>
    <template v-else>
      <div
        class="flex items-center justify-between rounded-xl border border-gray-100 dark:border-zinc-700/50 px-4 py-3"
      >
        <div>
          <span class="text-sm font-bold text-gray-700 dark:text-gray-200">聊天室新訊息通知</span>
          <p class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
            開啟後，即使沒有開著頁面，聊天室有新訊息也會跳出瀏覽器通知。
          </p>
        </div>
        <el-switch
          :model-value="isSubscribed"
          :loading="isLoading"
          :disabled="isLoading || permission === 'denied'"
          aria-label="聊天室推播通知開關"
          @update:model-value="handleToggle"
        />
      </div>
      <p v-if="permission === 'denied'" class="text-xs text-amber-600 dark:text-amber-400">
        瀏覽器通知權限已被封鎖，請至瀏覽器網站設定中手動允許通知後再回來開啟。
      </p>
    </template>
  </div>
</template>
