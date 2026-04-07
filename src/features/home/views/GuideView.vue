<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const drawerVisible = ref(false)

// 定義導覽清單
const menuItems = [
  { label: '新手上路與規範', path: '/guide' },
  { label: '飲食紀錄教學', path: '/guide/diet' },
  { label: '健身紀錄教學', path: '/guide/workout' },
]

function isCurrentRoute(path: string) {
  // 處理首頁與子路由的比對邏輯
  if (path === '/guide') return route.path === '/guide' || route.path === '/guide/'
  return route.path.startsWith(path)
}
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div
      class="md:hidden flex items-center justify-between mb-6 pb-4 border-b border-gray-200 dark:border-zinc-800"
    >
      <h1 class="text-xl font-bold text-gray-900 dark:text-white">功能指南</h1>
      <el-button @click="drawerVisible = true" :icon="'Menu'" circle />
    </div>

    <div class="flex flex-col md:flex-row gap-8">
      <aside class="hidden md:block w-64 flex-shrink-0">
        <div class="sticky top-24 space-y-1">
          <h2 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 px-3">目錄</h2>
          <RouterLink
            v-for="item in menuItems"
            :key="item.path"
            :to="item.path"
            class="block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200"
            :class="
              isCurrentRoute(item.path)
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-zinc-800'
            "
          >
            {{ item.label }}
          </RouterLink>
        </div>
      </aside>

      <main class="flex-1 min-w-0">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>

    <el-drawer
      v-model="drawerVisible"
      title="目錄"
      direction="ltr"
      size="280px"
      :with-header="true"
    >
      <div class="flex flex-col gap-2">
        <RouterLink
          v-for="item in menuItems"
          :key="item.path"
          :to="item.path"
          @click="drawerVisible = false"
          class="block px-4 py-3 rounded-lg text-base font-medium transition-colors"
          :class="
            isCurrentRoute(item.path)
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
              : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-zinc-800'
          "
        >
          {{ item.label }}
        </RouterLink>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
