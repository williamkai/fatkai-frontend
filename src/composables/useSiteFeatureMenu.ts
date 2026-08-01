import type { ComputedRef } from 'vue'
import {
  SystemModuleCode,
  type MenuGroupItem,
  type MenuItem,
  type MenuLeafItem,
} from '@/core/types'

/** 全站導覽選單樹：依登入狀態與模組開通過濾，供 TheHeader 與首頁 hub 共用同一份資料。 */
export function useSiteFeatureMenu(): ComputedRef<MenuItem[]> {
  const authStore = useAuthStore()

  return computed<MenuItem[]>(() => {
    const guestLinks: MenuLeafItem[] = [
      { name: '首頁', path: '/' },
      { name: '公開文章', path: '/articles' },
      { name: '使用指南', path: '/guide' },
      { name: '關於', path: '/about' },
    ]

    if (!authStore.isLoggedIn) {
      return guestLinks
    }

    // 登入後「/」固定顯示品牌歡迎內容，功能入口收斂在 /hub，故此處連到 /hub 而非 /。
    const authBaseLinks: MenuLeafItem[] = [{ name: '功能', path: '/hub' }]
    const canViewDashboard = [SystemModuleCode.DIET_LOG, SystemModuleCode.WORKOUT_LOG].some(
      (moduleCode) => authStore.hasModule(moduleCode),
    )

    const authMenuGroups: MenuGroupItem[] = [
      ...(canViewDashboard
        ? [
            {
              name: '統計分析',
              children: [{ name: '分析總覽', path: '/analytics' }],
            } satisfies MenuGroupItem,
          ]
        : []),
      {
        name: '更多',
        children: [
          { name: '使用指南', path: '/guide' },
          { name: '公開文章', path: '/articles' },
          { name: '關於', path: '/about' },
        ],
      },
      {
        name: '紀錄',
        children: [
          {
            name: '飲食紀錄',
            path: '/diet-log',
            requiredModulesAll: [
              SystemModuleCode.DIET_LOG,
              SystemModuleCode.BODY_METRIC,
              SystemModuleCode.FOOD_LIB,
            ],
          },
          {
            name: '健身紀錄',
            path: '/workout-log',
            requiredModulesAll: [SystemModuleCode.WORKOUT_LOG, SystemModuleCode.EXERCISE_LIB],
          },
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
        name: '理財',
        // 刻意不設 requiredModule：Finance 是 Local-Only 模組，沒有 FINANCE 權限一樣要看得到入口，
        // 只是進去後被鎖在純本機模式（見 useFinanceAccessMode.ts）。
        children: [{ name: '記帳理財', path: '/finance' }],
      },
    ]

    const filteredAuthGroups = authMenuGroups
      .map((group) => {
        const validChildren = group.children.filter((child) => {
          if (child.requiredModulesAll && child.requiredModulesAll.length > 0) {
            return child.requiredModulesAll.every((moduleCode) => authStore.hasModule(moduleCode))
          }
          if (!child.requiredModule) return true
          return authStore.hasModule(child.requiredModule)
        })

        return { ...group, children: validChildren }
      })
      .filter((group) => group.children.length > 0)

    return [...authBaseLinks, ...filteredAuthGroups]
  })
}
