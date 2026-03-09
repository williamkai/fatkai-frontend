<script setup lang="ts">
import AppLogo from '@/components/Base/AppLogo.vue'
import ThemeToggle from '@/components/ThemeToggle/ThemeToggle.vue'
import { SystemModuleCode, type MenuItem } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { computed, ref } from 'vue'
// import type { MenuItem } from '@/utils/types'
import HeaderDesktop from './HeaderDesktop.vue'
import HeaderMobile from './HeaderMobile.vue'

const authStore = useAuthStore()
const isMenuOpen = ref(false)

const links = computed<MenuItem[]>(() => {
  // 1. 任何狀態都顯示的基礎選單
  const baseLinks: MenuItem[] = [
    { name: '首頁', path: '/' },
    { name: '關於我', path: '/about' },
  ]

  if (!authStore.isLoggedIn) {
    return baseLinks
  }

  const publicAuthLinks: MenuItem[] = [{ name: '帳戶設定', path: '/user/profile' }]

  // 2. 登入後才顯示的進階選單 (標註所需模組)
  const authMenuGroups: MenuItem[] = [
    {
      name: '我的紀錄',
      children: [
        { name: '飲食紀錄', path: '/diet-log', requiredModule: SystemModuleCode.DIET_LOG },
        { name: '健身紀錄', path: '/workout-log', requiredModule: SystemModuleCode.WORKOUT_LOG },
      ],
    },
    {
      name: '資料庫',
      children: [
        { name: '食物資料庫', path: '/food-library', requiredModule: SystemModuleCode.FOOD_LIB },
        {
          name: '動作資料庫',
          path: '/exercise-library',
          requiredModule: SystemModuleCode.EXERCISE_LIB,
        },
      ],
    },
    {
      name: '筆記功能',
      children: [{ name: '筆記功能', path: '/note', requiredModule: SystemModuleCode.NOTE }],
    },
  ]

  // 3. 過濾無權限的模組
  const filteredAuthGroups = authMenuGroups
    .map((group) => {
      if (!group.children) return group

      // 檢查子項目的模組權限
      const validChildren = group.children.filter((child) => {
        if (!child.requiredModule) return true // 若沒設定 requiredModule，預設放行
        return authStore.hasModule(child.requiredModule)
      })

      return { ...group, children: validChildren }
    })
    // 4. 剔除底下已經沒有子項目的空分類 (例如完全沒有健身與飲食權限，就不顯示「我的紀錄」)
    .filter((group) => group.children && group.children.length > 0)

  const finalLinks = [...baseLinks, ...publicAuthLinks, ...filteredAuthGroups]

  return finalLinks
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
