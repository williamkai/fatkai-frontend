<script setup lang="ts">
/**
 * 全站頂部導覽：依登入狀態與模組開通過濾選單；手機寬度的導覽在 BottomTabBar。
 */
const authStore = useAuthStore()
const links = useSiteFeatureMenu()

const headerClass =
  'app-z-site-header fixed top-4 left-4 right-4 h-16 px-4 flex items-center justify-between transition-all rounded-2xl border border-white/20 shadow-xl bg-white/60 backdrop-blur-sm dark:bg-zinc-800/60 dark:border-zinc-700'
</script>

<template>
  <header :class="headerClass">
    <div class="flex items-center gap-2 md:gap-4">
      <BaseLogo />
      <div class="pl-2 md:pl-4 border-l border-gray-300 dark:border-zinc-700 h-6 flex items-center">
        <div class="scale-90 md:scale-100 origin-left">
          <ThemeToggle />
        </div>
      </div>
    </div>

    <div class="flex items-center gap-2">
      <HeaderDesktop :links="links" />

      <!-- lg 以上已有 HeaderDesktop 帳戶下拉選單的「帳戶設定」項目，這裡只在手機寬度顯示，避免重複 -->
      <RouterLink
        v-if="authStore.user"
        to="/user/profile"
        aria-label="帳戶設定"
        class="p-2 text-lg text-gray-600 hover:text-indigo-600 transition-colors lg:hidden dark:text-gray-300 dark:hover:text-indigo-400"
      >
        <el-icon><i-ep-setting /></el-icon>
      </RouterLink>
    </div>
  </header>
</template>
