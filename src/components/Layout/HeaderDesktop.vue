<script setup lang="ts">
import type { MenuItem } from '@/config/navigation/types'
import { useAuth } from '@/features/auth/composables/useAuth'

defineProps<{
  links: MenuItem[]
}>()

const authStore = useAuthStore()
const router = useRouter()
const { logout } = useAuth()

const handleAccountCommand = async (command: string | number | object): Promise<void> => {
  if (typeof command !== 'string') return

  if (command === 'profile') {
    await router.push('/user/profile')
    return
  }

  if (command === 'admin' && authStore.isAdmin) {
    await router.push('/admin')
    return
  }

  if (command === 'logout') {
    await logout()
  }
}

const coarsePointerQuery =
  typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)') : null
const isCoarsePointer = ref(coarsePointerQuery?.matches ?? false)
const dropdownTrigger = computed(() => (isCoarsePointer.value ? 'click' : 'hover'))

const handleCoarsePointerChange = (event: MediaQueryListEvent): void => {
  isCoarsePointer.value = event.matches
}

onMounted(() => {
  coarsePointerQuery?.addEventListener('change', handleCoarsePointerChange)
})

onUnmounted(() => {
  coarsePointerQuery?.removeEventListener('change', handleCoarsePointerChange)
})

const navLinkClass =
  'text-xs lg:text-sm font-bold px-2 lg:px-4 py-2 rounded-xl transition-colors opacity-80 hover:opacity-100 hover:bg-blue-500/10 cursor-pointer flex items-center gap-1 whitespace-nowrap text-gray-700! dark:text-gray-200!'
const primaryBtnClass =
  'text-sm font-bold px-3 lg:px-4 py-2 rounded-xl bg-blue-600 text-white shadow-lg hover:bg-blue-700 transition-all whitespace-nowrap'
</script>

<template>
  <div class="hidden lg:flex items-center gap-2">
    <template v-if="authStore.user">
      <nav class="flex items-center">
        <template v-for="link in links" :key="link.name">
          <el-dropdown
            v-if="link.children"
            :trigger="dropdownTrigger"
            placement="bottom"
            popper-class="theme-nav-dropdown"
          >
            <button type="button" :class="navLinkClass">
              {{ link.name }}
              <el-icon class="text-xs"><i-ep-arrow-down /></el-icon>
            </button>

            <template #dropdown>
              <el-dropdown-menu
                class="rounded-xl! p-2! min-w-37.5! border-none! dark:bg-zinc-800! bg-white shadow-xl"
              >
                <el-dropdown-item
                  v-for="child in link.children"
                  :key="child.path"
                  class="rounded-lg! hover:bg-blue-500/10! dark:hover:bg-zinc-700! transition-colors"
                >
                  <RouterLink
                    :to="child.path"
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
            :to="link.path"
            :class="navLinkClass"
            active-class="!opacity-100 bg-blue-500/10 text-blue-600 dark:text-blue-400"
          >
            {{ link.name }}
          </RouterLink>
        </template>
      </nav>

      <div class="ml-2 pl-4 border-l border-gray-300 dark:border-zinc-700">
        <el-dropdown
          :trigger="dropdownTrigger"
          placement="bottom-end"
          @command="handleAccountCommand"
        >
          <button
            type="button"
            aria-label="開啟帳戶選單"
            class="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-blue-500/10 transition-colors"
          >
            <div
              class="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold shadow-lg"
            >
              {{ authStore.avatarText }}
            </div>
            <el-icon class="text-xs text-gray-500 dark:text-zinc-300"><i-ep-arrow-down /></el-icon>
          </button>

          <template #dropdown>
            <el-dropdown-menu class="rounded-xl! p-2! min-w-35!">
              <el-dropdown-item command="profile">帳戶設定</el-dropdown-item>
              <el-dropdown-item
                v-if="authStore.isAdmin"
                command="admin"
                class="text-orange-500! font-bold!"
              >
                後台管理
              </el-dropdown-item>
              <el-dropdown-item command="logout" class="text-red-500!">登出</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </template>

    <template v-else>
      <nav class="flex items-center">
        <template v-for="link in links" :key="link.name">
          <RouterLink v-if="!link.children" :to="link.path" :class="navLinkClass">
            {{ link.name }}
          </RouterLink>
        </template>
      </nav>
      <div class="flex items-center gap-2 ml-2 pl-4 border-l border-gray-300 dark:border-zinc-700">
        <RouterLink to="/login" :class="primaryBtnClass"> 登入/註冊 </RouterLink>
      </div>
    </template>
  </div>
</template>

<style>
html.dark .theme-nav-dropdown.el-popper {
  --el-bg-color-overlay: #27272a !important;
  --el-border-color-light: #3f3f46 !important;
  --el-dropdown-menu-box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3) !important;
}

html:not(.dark) .theme-nav-dropdown.el-popper {
  --el-border-color-light: transparent !important;
  --el-dropdown-menu-box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1) !important;
}
</style>
