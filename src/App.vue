<script setup lang="ts">
import zhTw from 'element-plus/es/locale/lang/zh-tw'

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
