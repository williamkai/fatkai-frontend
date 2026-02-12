<script setup lang="ts">
// 1. 引入繁體中文語系包 (這個因為是純資料物件，通常還是習慣手動引入)
import zhTw from 'element-plus/es/locale/lang/zh-tw'

// 2. onMounted 直接用，不用 import (AutoImport 插件幫你做掉了)
onMounted(() => {
  const version = import.meta.env.VITE_APP_VERSION
  const banner = `
    Kai Studio Backend System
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

<style scoped>
/* 之後這裡可以放全域的 CSS Reset */
</style>
