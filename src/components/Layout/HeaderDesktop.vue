<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { authAPI } from '@/api/auth' // ★ 引入 API
import { ElMessage } from 'element-plus'

defineProps<{
  links: { name: string; path: string }[]
}>()

const authStore = useAuthStore()
const router = useRouter()

// ★★★ 修正後的登出邏輯 ★★★
const handleLogout = async () => {
  try {
    // 1. 先通知後端登出 (這會刪除後端的 Token)
    await authAPI.logout()
    ElMessage.success('已安全登出')
  } catch (error) {
    // 就算後端報錯 (例如 Token 早就過期)，前端也要繼續執行登出
    console.error('後端登出異常，強制清除前端狀態', error)
  } finally {
    // 2. 清除前端 Store 狀態
    authStore.logout()
    // 3. 跳轉回首頁或登入頁
    router.replace('/login')
  }
}

const navLinkClass =
  'text-sm font-bold px-4 py-2 rounded-xl transition-colors opacity-80 hover:opacity-100 hover:bg-blue-500/10'

const primaryBtnClass =
  'text-sm font-bold px-4 py-2 rounded-xl bg-blue-600 text-white shadow-lg hover:bg-blue-700 transition-all'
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
        <RouterLink
          v-for="link in links"
          :key="link.path"
          :to="link.path"
          :class="navLinkClass"
          active-class="!opacity-100 bg-blue-500/10 text-blue-600"
        >
          {{ link.name }}
        </RouterLink>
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
        <RouterLink v-for="link in links" :key="link.path" :to="link.path" :class="navLinkClass">
          {{ link.name }}
        </RouterLink>
      </nav>

      <div class="flex items-center gap-2 ml-2 pl-4 border-l border-gray-300 dark:border-zinc-700">
        <RouterLink to="/login" :class="primaryBtnClass"> 登入 </RouterLink>
      </div>
    </template>
  </div>
</template>
