<script setup lang="ts">
/**
 * 根元件：包一層 Element Plus 繁體語系，並渲染頂層 RouterView。
 * 開發模式下 onMounted 會於主控台輸出環境／API 位址（正式站不輸出）。
 */
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import { useCrossTabIdentityGuard } from '@/composables/useCrossTabIdentityGuard'
import { useAppBootstrapSync } from '@/offline/sync/useAppBootstrapSync'
import { useRouteSeoSync } from '@/seo/useRouteSeoSync'

useAppBootstrapSync()
useRouteSeoSync()
useCrossTabIdentityGuard()

onMounted(() => {
  // 僅開發環境輸出，避免正式站揭露 API 基底位址等資訊
  if (!import.meta.env.DEV) return
  const version = import.meta.env.VITE_APP_VERSION
  const banner = `
    Kai Studio Web
    -------------------------
    Environment: ${import.meta.env.MODE}
    API Base: ${import.meta.env.VITE_API_BASE_URL}
    Version: ${version}
  `
  console.log(`%c${banner}`, 'color: #42b883; font-weight: bold;')
})
</script>

<template>
  <ElConfigProvider :locale="zhTw">
    <RouterView />
  </ElConfigProvider>
</template>
