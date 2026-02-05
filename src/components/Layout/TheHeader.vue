<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import ThemeToggle from '@/components/ThemeToggle/ThemeToggle.vue'
import AppLogo from '@/components/Base/AppLogo.vue'

// 引入拆分後的元件
import HeaderDesktop from './HeaderDesktop.vue'
import HeaderMobile from './HeaderMobile.vue'

export interface MenuItem {
  name: string
  path?: string // 如果有子選單，path 可以是 undefined
  children?: MenuItem[]
}

const authStore = useAuthStore()
const isMenuOpen = ref(false)

// 導航資料邏輯 (唯一保留的業務邏輯)
const links = computed<MenuItem[]>(() => {
  if (!authStore.user) {
    return [
      { name: '首頁', path: '/' },
      { name: '關於我', path: '/about' },
    ]
  }

  return [
    { name: '首頁', path: '/' },

    // 分組一：我的紀錄
    {
      name: '我的紀錄',
      children: [
        { name: '飲食紀錄', path: '/diet-logs' },
        { name: '健身紀錄', path: '/workout-logs' },
      ],
    },

    // 分組二：資料庫
    {
      name: '資料庫',
      children: [
        { name: '食物資料庫', path: '/food-items' },
        { name: '動作資料庫', path: '/exercises' },
      ],
    },

    { name: '關於我', path: '/about' },
  ]
})

const headerClass =
  'fixed top-4 left-4 right-4 h-16 z-[100] px-4 flex items-center justify-between transition-all rounded-2xl border border-white/20 shadow-xl bg-white/60 backdrop-blur-sm dark:bg-zinc-800/60 dark:border-zinc-700'
</script>

<template>
  <header :class="headerClass">
    <div class="flex items-center gap-2 md:gap-4">
      <AppLogo />
      <div class="pl-2 md:pl-4 border-l border-gray-300 dark:border-zinc-700 h-6 flex items-center">
        <div class="scale-90 md:scale-100 origin-left">
          <ThemeToggle />
        </div>
      </div>
    </div>

    <div class="flex items-center gap-2">
      <HeaderDesktop :links="links" />

      <HeaderMobile
        :is-open="isMenuOpen"
        :links="links"
        @toggle="isMenuOpen = !isMenuOpen"
        @close="isMenuOpen = false"
      />
    </div>
  </header>
</template>
