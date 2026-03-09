<script setup lang="ts">
import ThemeToggle from '@/components/ThemeToggle/ThemeToggle.vue'
import { useAuthStore } from '@/stores/auth'
import { ref } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'

const authStore = useAuthStore()
const router = useRouter()
const isSidebarOpen = ref(false)

const handleLogout = () => {
  authStore.logout()
  router.push('/login')
}

// 樣式
const navItemStyles =
  'flex items-center gap-3 p-3 rounded-xl transition-all hover:bg-zinc-800 text-zinc-400 hover:text-white'
</script>

<template>
  <div
    class="flex min-h-screen bg-gray-100 text-gray-900 transition-colors duration-300 dark:bg-zinc-950 dark:text-zinc-100"
  >
    <div
      v-if="isSidebarOpen"
      class="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm"
      @click="isSidebarOpen = false"
    ></div>

    <aside
      class="fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-zinc-900 text-white transition-transform duration-300 ease-in-out md:relative md:translate-x-0"
      :class="isSidebarOpen ? 'translate-x-0' : '-translate-x-full'"
    >
      <div class="p-6 border-b border-zinc-800 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div
            class="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold"
          >
            K
          </div>
          <span class="text-xl font-black tracking-tighter">ADMIN</span>
        </div>
        <button @click="isSidebarOpen = false" class="md:hidden text-zinc-500 hover:text-white">
          ✕
        </button>
      </div>

      <nav class="flex-1 p-4 space-y-1">
        <p class="px-3 py-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
          主要功能
        </p>
        <RouterLink
          to="/admin/users"
          :class="navItemStyles"
          active-class="bg-zinc-800 text-white"
          @click="isSidebarOpen = false"
        >
          <span class="text-lg">👥</span> 使用者管理
        </RouterLink>

        <RouterLink
          to="/admin/modules"
          :class="navItemStyles"
          active-class="bg-zinc-800 text-white"
          @click="isSidebarOpen = false"
        >
          <span class="text-lg">📦</span> 模組與審核
        </RouterLink>

        <RouterLink
          to="/admin/roles"
          :class="navItemStyles"
          active-class="bg-zinc-800 text-white"
          @click="isSidebarOpen = false"
        >
          <span class="text-lg">🛡️</span> 角色與權限
        </RouterLink>

        <RouterLink
          to="/admin"
          :class="navItemStyles"
          active-class="bg-zinc-800 text-white"
          @click="isSidebarOpen = false"
        >
          <span class="text-lg">📊</span> 數據總覽
        </RouterLink>
        <div class="pt-4 mt-6 border-t border-zinc-800">
          <RouterLink to="/" :class="`${navItemStyles} text-blue-400 hover:text-blue-300`">
            <span class="text-lg">🏠</span> 回到前台
          </RouterLink>
        </div>
      </nav>

      <div class="p-4 border-t border-zinc-800 bg-zinc-950/30">
        <div class="flex items-center gap-3 p-2 mb-4">
          <div
            class="w-10 h-10 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center text-blue-400 font-bold"
          >
            {{ authStore.user?.username?.charAt(0) || 'A' }}
          </div>
          <div class="overflow-hidden">
            <p class="text-sm font-bold truncate">{{ authStore.user?.username }}</p>
            <p class="text-[10px] text-zinc-500 uppercase tracking-tighter">系統管理員</p>
          </div>
        </div>
        <button
          @click="handleLogout"
          class="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-red-400 hover:bg-red-400/10 transition-all border border-red-400/20 hover:border-red-400/40"
        >
          安全登出
        </button>
      </div>
    </aside>

    <main class="flex-1 flex flex-col min-w-0">
      <header
        class="h-16 bg-white border-b border-gray-200 px-4 md:px-8 flex items-center justify-between sticky top-0 z-30 transition-colors shadow-sm dark:bg-zinc-900 dark:border-zinc-800"
      >
        <div class="flex items-center gap-4">
          <button @click="isSidebarOpen = true" class="md:hidden p-2 -ml-2">☰</button>
          <h2 class="font-bold text-lg tracking-tight">控制台</h2>
        </div>
        <div class="flex items-center gap-4">
          <ThemeToggle />
          <div class="hidden sm:flex flex-col items-end">
            <span class="text-[10px] text-green-500 font-bold flex items-center gap-1">
              <span class="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
              SYSTEM ONLINE
            </span>
          </div>
        </div>
      </header>

      <section class="p-4 md:p-8 overflow-y-auto">
        <div class="max-w-7xl mx-auto">
          <RouterView />
        </div>
      </section>
    </main>
  </div>
</template>
