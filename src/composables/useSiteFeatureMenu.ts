import type { ComputedRef } from 'vue'
import { buildMenuGroups, desktopNavGroups } from '@/core/navigation/menuConfig'
import { useIsPwaStandalone } from '@/core/offline/useIsPwaStandalone'
import type { MenuItem, MenuLeafItem } from '@/core/types'

/**
 * 全站導覽選單樹：依登入狀態與模組開通過濾，供 TheHeader 與首頁 hub 共用同一份資料。
 * 分群規則定義在 `core/navigation/menuConfig.ts` 的 `desktopNavGroups`；
 * 手機底部導覽抽屜（BottomTabBar.vue）用的是同檔案裡另一份 `bottomTabGroups`，分法不同但共用同一份項目權限定義。
 */
export function useSiteFeatureMenu(): ComputedRef<MenuItem[]> {
  const authStore = useAuthStore()
  const { isPwaStandalone } = useIsPwaStandalone()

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
    const groups = buildMenuGroups(desktopNavGroups, {
      hasModule: (code) => authStore.hasModule(code),
      isPwaStandalone: isPwaStandalone.value,
    })

    return [...authBaseLinks, ...groups]
  })
}
