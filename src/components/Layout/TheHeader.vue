<script setup lang="ts">
/**
 * 全站頂部導覽：依登入狀態與模組開通過濾選單；桌面與手機版拆成子元件。
 */
import { SystemModuleCode, type MenuItem } from '@/core/types'

const authStore = useAuthStore()
const isMenuOpen = ref(false)

const links = computed<MenuItem[]>(() => {
  const publicArticlesLink: MenuItem = { name: '公開文章', path: '/articles' }

  const guestLinks: MenuItem[] = [
    { name: '首頁', path: '/' },
    publicArticlesLink,
    { name: '使用指南', path: '/guide' },
    { name: '關於', path: '/about' },
  ]

  if (!authStore.isLoggedIn) {
    return guestLinks
  }

  const authBaseLinks: MenuItem[] = [{ name: '首頁', path: '/' }, publicArticlesLink]
  const canViewDashboard = [
    SystemModuleCode.DIET_LOG,
    SystemModuleCode.WORKOUT_LOG,
    SystemModuleCode.BODY_METRIC,
  ].some((moduleCode) => authStore.hasModule(moduleCode))

  const authMenuGroups: MenuItem[] = [
    ...(canViewDashboard
      ? [
          {
            name: '統計分析',
            children: [{ name: '分析總覽', path: '/analytics' }],
          } satisfies MenuItem,
        ]
      : []),
    {
      name: '更多',
      children: [
        { name: '使用指南', path: '/guide' },
        { name: '關於', path: '/about' },
      ],
    },
    {
      name: '紀錄',
      children: [
        { name: '飲食紀錄', path: '/diet-log', requiredModule: SystemModuleCode.DIET_LOG },
        { name: '健身紀錄', path: '/workout-log', requiredModule: SystemModuleCode.WORKOUT_LOG },
        { name: '體態紀錄', path: '/body-metric', requiredModule: SystemModuleCode.BODY_METRIC },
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
      name: '筆記',
      children: [{ name: '我的筆記', path: '/note', requiredModule: SystemModuleCode.NOTE }],
    },
    {
      name: '財務',
      children: [
        { name: '財務儀表板', path: '/finance', requiredModule: SystemModuleCode.FINANCE },
        {
          name: '交易記錄',
          path: '/finance/transactions',
          requiredModule: SystemModuleCode.FINANCE,
        },
        { name: '帳戶管理', path: '/finance/accounts', requiredModule: SystemModuleCode.FINANCE },
        { name: '財務報表', path: '/finance/reports', requiredModule: SystemModuleCode.FINANCE },
        { name: '收支分類', path: '/finance/categories', requiredModule: SystemModuleCode.FINANCE },
      ],
    },
  ]

  const filteredAuthGroups = authMenuGroups
    .map((group) => {
      if (!group.children) return group

      const validChildren = group.children.filter((child) => {
        if (!child.requiredModule) return true
        return authStore.hasModule(child.requiredModule)
      })

      return { ...group, children: validChildren }
    })
    .filter((group) => group.children && group.children.length > 0)

  const finalLinks = [...authBaseLinks, ...filteredAuthGroups]

  return finalLinks
})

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

      <HeaderMobile
        :is-open="isMenuOpen"
        :links="links"
        @toggle="isMenuOpen = !isMenuOpen"
        @close="isMenuOpen = false"
      />
    </div>
  </header>
</template>
