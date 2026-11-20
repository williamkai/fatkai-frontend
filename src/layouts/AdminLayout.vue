<script setup lang="ts">
import { isShopEnabled } from '@/config/featureFlags'
/**
 * 後台管理版面：側欄導覽、登出；僅供 `allowedRoles: admin` 等路由使用。
 */

const authStore = useAuthStore()
const { logout } = useAuth()
const isSidebarOpen = ref(false)

const handleLogout = async () => {
  await logout()
}

const navItemStyles =
  'flex items-center gap-3 p-3 rounded-xl transition-all hover:bg-zinc-800 text-zinc-400 hover:text-white'

/** 後台側欄導覽項目；新增後台頁面時在此補一筆 */
const ADMIN_NAV_ITEMS: readonly { to: string; icon: string; label: string }[] = [
  { to: '/admin/users', icon: '👥', label: '使用者管理' },
  { to: '/admin/modules', icon: '📦', label: '模組與審核' },
  { to: '/admin/roles', icon: '🛡️', label: '角色與權限' },
  { to: '/admin/files', icon: '🗂️', label: '檔案管理' },
  { to: '/admin/notes/pending', icon: '📝', label: '筆記管理' },
  { to: '/admin/foods', icon: '🍎', label: '食物庫管理' },
  { to: '/admin/food-catalog', icon: '🏪', label: '食物廠商與分類' },
  { to: '/admin/food-import', icon: '📥', label: '食物匯入' },
  { to: '/admin/exercises', icon: '🏋️‍♂️', label: '動作庫管理' },
  ...(isShopEnabled()
    ? [
        { to: '/admin/shop', icon: '🛍️', label: '商品管理' },
        { to: '/admin/shop-orders', icon: '🧾', label: '訂單管理' },
      ]
    : []),
  { to: '/admin/image-transform', icon: '🎨', label: '圖片轉換風格' },
  { to: '/admin/test-email', icon: '📮', label: '測試信件' },
]
</script>

<template>
  <div
    class="min-h-screen bg-gray-100 text-gray-900 transition-colors duration-300 dark:bg-zinc-950 dark:text-zinc-100"
  >
    <div
      v-if="isSidebarOpen"
      class="app-z-admin-backdrop fixed inset-0 bg-black/50 md:hidden backdrop-blur-sm"
      @click="isSidebarOpen = false"
    ></div>

    <aside
      id="admin-sidebar"
      class="app-z-admin-sidebar fixed inset-y-0 left-0 w-64 flex flex-col bg-zinc-900 text-white transition-transform duration-300 ease-in-out -translate-x-full md:translate-x-0"
      :class="isSidebarOpen ? 'translate-x-0' : ''"
    >
      <div class="shrink-0 p-6 border-b border-zinc-800 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div
            class="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold"
          >
            K
          </div>
          <span class="text-xl font-black tracking-tighter">ADMIN</span>
        </div>
        <button
          type="button"
          aria-label="關閉後台導覽"
          @click="isSidebarOpen = false"
          class="md:hidden text-zinc-500 hover:text-white"
        >
          ✕
        </button>
      </div>

      <nav
        aria-label="後台導覽"
        class="admin-nav-scroll min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-4"
      >
        <p class="px-3 py-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
          主要功能
        </p>
        <RouterLink
          v-for="item in ADMIN_NAV_ITEMS"
          :key="item.to"
          :to="item.to"
          :class="navItemStyles"
          active-class="bg-zinc-800 text-white"
          @click="isSidebarOpen = false"
        >
          <span class="text-lg">{{ item.icon }}</span> {{ item.label }}
        </RouterLink>

        <div class="pt-4 mt-6 border-t border-zinc-800">
          <RouterLink to="/" :class="`${navItemStyles} text-blue-400 hover:text-blue-300`">
            <span class="text-lg">🏠</span> 回到前台
          </RouterLink>
        </div>
      </nav>

      <div class="shrink-0 p-4 border-t border-zinc-800 bg-zinc-950/30">
        <div class="flex items-center gap-3 p-2 mb-4">
          <div
            class="w-10 h-10 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center text-blue-400 font-bold"
          >
            {{ authStore.avatarText }}
          </div>
          <div class="overflow-hidden">
            <p class="text-sm font-bold truncate">{{ authStore.user?.username }}</p>
            <p class="text-[10px] text-zinc-500 uppercase tracking-tighter">
              {{ authStore.roleName }}
            </p>
          </div>
        </div>
        <button
          type="button"
          @click="handleLogout"
          class="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-red-400 hover:bg-red-400/10 transition-all border border-red-400/20 hover:border-red-400/40"
        >
          安全登出
        </button>
      </div>
    </aside>

    <main class="flex min-h-screen min-w-0 flex-col md:ml-64">
      <header
        class="app-z-admin-topbar h-16 bg-white border-b border-gray-200 px-4 md:px-8 flex items-center justify-between sticky top-0 transition-colors shadow-sm dark:bg-zinc-900 dark:border-zinc-800"
      >
        <div class="flex items-center gap-4">
          <button
            type="button"
            aria-label="開啟後台導覽"
            :aria-expanded="isSidebarOpen"
            aria-controls="admin-sidebar"
            @click="isSidebarOpen = true"
            class="md:hidden p-2 -ml-2"
          >
            ☰
          </button>
          <h2 class="font-bold text-lg tracking-tight">控制台</h2>
        </div>
        <ThemeToggle />
      </header>

      <section class="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
        <div class="max-w-7xl mx-auto">
          <RouterView />
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
/* 深色側欄用細捲軸；平常幾乎隱形，滑過側欄才顯示，仍保留「還能往下捲」的提示 */
.admin-nav-scroll {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
.admin-nav-scroll:hover,
.admin-nav-scroll:focus-within {
  scrollbar-color: rgb(113 113 122 / 0.6) transparent;
}
.admin-nav-scroll::-webkit-scrollbar {
  width: 6px;
}
.admin-nav-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.admin-nav-scroll::-webkit-scrollbar-thumb {
  border-radius: 9999px;
  background-color: transparent;
}
.admin-nav-scroll:hover::-webkit-scrollbar-thumb,
.admin-nav-scroll:focus-within::-webkit-scrollbar-thumb {
  background-color: rgb(113 113 122 / 0.6);
}
</style>
