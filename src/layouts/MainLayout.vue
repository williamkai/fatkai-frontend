<script setup lang="ts">
import { RouterView } from 'vue-router'
import TheHeader from '@/components/Layout/TheHeader.vue' // 引入剛剛拆好的 Header
</script>

<template>
  <div
    class="min-h-screen flex flex-col bg-gray-50 text-gray-900 transition-colors duration-300 dark:bg-zinc-900 dark:text-white"
  >
    <TheHeader />

    <main class="flex-1 container mx-auto px-6 pt-32 pb-10">
      <RouterView />
    </main>

    <footer
      class="py-6 text-center text-sm text-gray-400 border-t border-gray-200 dark:border-zinc-800"
    >
      &copy; 2026 Kai Studio. All rights reserved.
    </footer>
  </div>
</template>
