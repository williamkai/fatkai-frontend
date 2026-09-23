<script setup lang="ts">
/**
 * 一般站版面：頂部導覽、主內容區、頁尾；子路由由 `RouterView` 渲染。
 */
</script>

<template>
  <div
    class="min-h-screen flex flex-col bg-gray-50 text-gray-900 transition-colors duration-300 dark:bg-zinc-900 dark:text-white"
  >
    <TheHeader />

    <main class="flex-1 container mx-auto px-6 pt-32 pb-24 lg:pb-10">
      <RouterView />
    </main>

    <BottomTabBar />

    <TheFooter />
  </div>
</template>
