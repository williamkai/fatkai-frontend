<script setup lang="ts">
import type { MenuItem } from '@/core/types'
import { useAuth } from '@/features/auth/composables/useAuth'

defineProps<{
  isOpen: boolean
  links: MenuItem[]
}>()

const emit = defineEmits<{
  (e: 'toggle'): void
  (e: 'close'): void
}>()

const authStore = useAuthStore()
const { logout } = useAuth()

const handleLogout = async (): Promise<void> => {
  emit('close')
  await logout()
}

const mobileLinkClass =
  'block text-base font-bold p-3 rounded-xl hover:bg-blue-500/10 transition-all text-gray-700 dark:text-gray-200 ml-2'
const groupTitleClass = 'text-xs font-bold text-gray-400 uppercase tracking-widest mt-4 mb-1 px-2'
</script>

<template>
  <button
    type="button"
    class="lg:hidden p-2 text-2xl"
    :aria-label="isOpen ? '關閉導覽選單' : '開啟導覽選單'"
    :aria-expanded="isOpen"
    aria-controls="mobile-site-menu"
    @click="emit('toggle')"
  >
    ☰
  </button>

  <div
    id="mobile-site-menu"
    class="app-z-nav-dropdown absolute top-[calc(100%+0.75rem)] left-0 right-0 bg-white/95 border border-gray-200 rounded-2xl shadow-2xl overflow-hidden lg:hidden transition-all duration-300 ease-in-out dark:bg-zinc-900/95 dark:border-zinc-800"
    :aria-hidden="!isOpen"
    :class="
      isOpen
        ? 'max-h-250 opacity-100 translate-y-0'
        : 'max-h-0 opacity-0 -translate-y-4 pointer-events-none'
    "
  >
    <div class="flex flex-col p-4 space-y-1 overflow-y-auto max-h-[40vh]">
      <template v-for="link in links" :key="link.name">
        <template v-if="link.children">
          <div :class="groupTitleClass">{{ link.name }}</div>
          <RouterLink
            v-for="child in link.children"
            :key="child.path"
            :to="child.path"
            @click="emit('close')"
            :class="mobileLinkClass"
          >
            {{ child.name }}
          </RouterLink>
        </template>

        <RouterLink
          v-else
          :to="link.path"
          @click="emit('close')"
          :class="mobileLinkClass.replace('ml-2', '')"
        >
          {{ link.name }}
        </RouterLink>
      </template>

      <div class="h-px bg-gray-100 dark:bg-zinc-800 my-2"></div>

      <template v-if="authStore.user">
        <RouterLink to="/user/profile" @click="emit('close')" :class="[mobileLinkClass, 'ml-0!']">
          帳戶設定
        </RouterLink>

        <RouterLink
          v-if="authStore.isAdmin"
          to="/admin"
          @click="emit('close')"
          :class="[mobileLinkClass, 'text-orange-500!', 'ml-0!']"
        >
          後台管理
        </RouterLink>

        <button
          type="button"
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
          登入/註冊
        </RouterLink>
      </template>
    </div>
  </div>
</template>
