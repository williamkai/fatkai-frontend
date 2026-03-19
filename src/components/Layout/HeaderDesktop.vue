<script setup lang="ts">
import type { MenuItem } from '@/core/types'

defineProps<{
  links: MenuItem[]
}>()

const authStore = useAuthStore()
const router = useRouter()

// const handleLogout = async () => {
//   // ... (保持原本的登出邏輯) ...
//   try {
//     await authAPI.logout()
//     ElMessage.success('已安全登出')
//   } catch (error) {
//     console.error('後端登出異常', error)
//   } finally {
//     authStore.logout()
//     router.replace('/login')
//   }
// }
const handleLogout = () => {
  // 1. 既然後端沒有登出接口，我們不需要 await authAPI.logout()
  // 直接執行前端登出邏輯即可

  // 2. 清除 Pinia 狀態 (因為有持久化，這也會同步清除 localStorage)
  authStore.logout()

  // 3. 提示並跳轉
  ElMessage.success('已安全登出')
  router.replace('/login')
}

const dropdownTrigger = computed(() => {
  // 為了避免 SSR 或環境問題，加個簡單的判斷
  if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
    return 'click'
  }
  return 'hover'
})

const navLinkClass =
  'text-sm font-bold px-2 lg:px-4 py-2 rounded-xl transition-colors opacity-80 hover:opacity-100 hover:bg-blue-500/10 cursor-pointer flex items-center gap-1 whitespace-nowrap'
const primaryBtnClass =
  'text-sm font-bold px-3 lg:px-4 py-2 rounded-xl bg-blue-600 text-white shadow-lg hover:bg-blue-700 transition-all whitespace-nowrap'
</script>

<template>
  <div class="hidden md:flex items-center gap-2">
    <template v-if="authStore.user">
      <RouterLink
        v-if="authStore.isAdmin"
        to="/admin"
        class="font-bold text-orange-500 hover:text-orange-600 mr-2"
      >
        後台管理
      </RouterLink>

      <nav class="flex items-center">
        <template v-for="link in links" :key="link.name">
          <el-dropdown
            v-if="link.children"
            :trigger="dropdownTrigger"
            placement="bottom"
            popper-class="theme-nav-dropdown"
          >
            <span :class="navLinkClass">
              {{ link.name }}
              <el-icon class="text-xs"><i-ep-arrow-down /></el-icon>
            </span>

            <template #dropdown>
              <el-dropdown-menu
                class="!rounded-xl !p-2 !min-w-[150px] !border-none dark:!bg-zinc-800 bg-white shadow-xl"
              >
                <el-dropdown-item
                  v-for="child in link.children"
                  :key="child.path"
                  class="!rounded-lg hover:!bg-blue-500/10 dark:hover:!bg-zinc-700 transition-colors"
                >
                  <RouterLink
                    :to="child.path!"
                    class="block w-full py-1 font-bold text-gray-700 dark:text-gray-200"
                  >
                    {{ child.name }}
                  </RouterLink>
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>

          <RouterLink
            v-else
            :to="link.path!"
            :class="navLinkClass"
            active-class="!opacity-100 bg-blue-500/10 text-blue-600"
          >
            {{ link.name }}
          </RouterLink>
        </template>
      </nav>

      <div class="flex items-center gap-3 ml-2 pl-4 border-l border-gray-300 dark:border-zinc-700">
        <div
          class="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold shadow-lg"
        >
          {{ authStore.user.username.charAt(0).toUpperCase() }}
        </div>
        <button
          @click="handleLogout"
          class="text-sm font-bold text-gray-500 hover:text-red-500 transition-colors"
        >
          登出
        </button>
      </div>
    </template>

    <template v-else>
      <nav class="flex items-center">
        <RouterLink v-for="link in links" :key="link.path" :to="link.path!" :class="navLinkClass">
          {{ link.name }}
        </RouterLink>
      </nav>
      <div class="flex items-center gap-2 ml-2 pl-4 border-l border-gray-300 dark:border-zinc-700">
        <RouterLink to="/login" :class="primaryBtnClass"> 登入 </RouterLink>
      </div>
    </template>
  </div>
</template>

<style>
/* 針對我們自訂的 theme-nav-dropdown，直接覆寫 Element Plus 的底層變數 */

/* 🌙 暗色模式：替換為 Tailwind 的 zinc-800 與 zinc-700 色票 */
html.dark .theme-nav-dropdown.el-popper {
  --el-bg-color-overlay: #27272a !important; /* 背景色：zinc-800 */
  --el-border-color-light: #3f3f46 !important; /* 邊框色：zinc-700 */
  --el-dropdown-menu-box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3) !important;
}

/* ☀️ 亮色模式：將邊框設為透明，並給予柔和的高級陰影 */
html:not(.dark) .theme-nav-dropdown.el-popper {
  --el-border-color-light: transparent !important; /* 隱藏邊框 */
  --el-dropdown-menu-box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1) !important;
}
</style>
