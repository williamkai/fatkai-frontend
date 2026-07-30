<script setup lang="ts">
/**
 * 訪客單頁流程版面：保留頂部導覽與底部 Tab Bar（讓使用者能返回首頁等其他頁面），
 * 但拿掉頁尾——避免登入／註冊等單一動作頁面被頁尾內容拉長，出現不必要的捲動。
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
  </div>
</template>
