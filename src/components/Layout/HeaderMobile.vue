<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { authAPI } from '@/api/auth'
import { ElMessage } from 'element-plus'
import type { MenuItem } from '@/utils/types'

defineProps<{
  isOpen: boolean
  links: MenuItem[]
}>()

const emit = defineEmits<{
  (e: 'toggle'): void
  (e: 'close'): void
}>()

const authStore = useAuthStore()
const router = useRouter()

const handleLogout = () => {
  // 關閉手機版選單
  emit('close')

  // 直接清除前端狀態
  authStore.logout()

  ElMessage.success('已安全登出')
  router.replace('/login')
}
// const handleLogout = async () => {
//   emit('close')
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

const mobileLinkClass =
  'block text-base font-bold p-3 rounded-xl hover:bg-blue-500/10 transition-all text-gray-700 dark:text-gray-200 ml-2'
const groupTitleClass = 'text-xs font-bold text-gray-400 uppercase tracking-widest mt-4 mb-1 px-2'
</script>

<template>
  <button class="md:hidden p-2 text-2xl" @click="emit('toggle')">☰</button>

  <div
    class="absolute top-[calc(100%+0.75rem)] left-0 right-0 bg-white/95 border border-gray-200 rounded-2xl shadow-2xl overflow-hidden md:hidden z-[110] transition-all duration-300 ease-in-out dark:bg-zinc-900/95 dark:border-zinc-800"
    :class="
      isOpen
        ? 'max-h-[600px] opacity-100 translate-y-0'
        : 'max-h-0 opacity-0 -translate-y-4 pointer-events-none'
    "
  >
    <div class="flex flex-col p-4 space-y-1 overflow-y-auto max-h-[70vh]">
      <template v-for="link in links" :key="link.name">
        <template v-if="link.children">
          <div :class="groupTitleClass">{{ link.name }}</div>
          <RouterLink
            v-for="child in link.children"
            :key="child.path"
            :to="child.path!"
            @click="emit('close')"
            :class="mobileLinkClass"
          >
            {{ child.name }}
          </RouterLink>
        </template>

        <RouterLink
          v-else
          :to="link.path!"
          @click="emit('close')"
          :class="mobileLinkClass.replace('ml-2', '')"
        >
          {{ link.name }}
        </RouterLink>
      </template>

      <div class="h-px bg-gray-100 dark:bg-zinc-800 my-2"></div>

      <template v-if="authStore.user">
        <RouterLink
          v-if="authStore.isAdmin"
          to="/admin"
          @click="emit('close')"
          :class="[mobileLinkClass, '!text-orange-500', '!ml-0']"
        >
          後台管理
        </RouterLink>

        <button
          @click="handleLogout"
          class="w-full text-left block text-base font-bold p-3 rounded-xl hover:bg-red-50 text-red-500 transition-all dark:hover:bg-red-900/20"
        >
          登出
        </button>
      </template>

      <template v-else>
        <RouterLink
          to="/login"
          @click="emit('close')"
          class="block text-center text-base font-bold p-3 rounded-xl bg-blue-600 text-white shadow-lg active:scale-95 transition-all"
        >
          立即登入
        </RouterLink>
      </template>
    </div>
  </div>
</template>
