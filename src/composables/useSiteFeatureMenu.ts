import type { ComputedRef } from 'vue'
import { desktopNavGroups, menuItemRegistry, toMenuLeaf } from '@/config/navigation/menuConfig'
import { useMenuAccess, useMenuGroups } from './useMenuGroups'
import type { MenuItem, MenuLeafItem } from '@/config/navigation/types'

/** 訪客選單候選項目；可見性仍由共用路由檢查決定。 */
const GUEST_LINKS: MenuLeafItem[] = [
  { name: '首頁', path: '/' },
  toMenuLeaf(menuItemRegistry.publicArticles),
  toMenuLeaf(menuItemRegistry.shop),
  toMenuLeaf(menuItemRegistry.guide),
  toMenuLeaf(menuItemRegistry.about),
]

/**
 * 全站導覽選單樹：依登入狀態與模組開通過濾，供 TheHeader 與首頁 hub 共用同一份資料。
 * 分群規則定義在 `config/navigation/menuConfig.ts` 的 `desktopNavGroups`；
 * 手機底部導覽抽屜（BottomTabBar.vue）用的是同檔案裡另一份 `bottomTabGroups`，分法不同但共用同一份項目權限定義。
 */
export function useSiteFeatureMenu(): ComputedRef<MenuItem[]> {
  const authStore = useAuthStore()
  const desktopGroups = useMenuGroups(desktopNavGroups)
  const canAccess = useMenuAccess()

  return computed<MenuItem[]>(() => {
    if (!authStore.isLoggedIn) {
      return GUEST_LINKS.filter((item: MenuLeafItem): boolean => canAccess(item.path))
    }

    // 桌面導覽列的各分群（紀錄／資料庫／筆記…）已能直接前往各功能，不再額外放一個連到
    // /hub 的「功能」入口——/hub 在桌面寬螢幕上本來就只顯示歡迎詞、要人「從上方導覽列選擇」
    // （見 HomeHub.vue），對桌面使用者是多餘的重複導覽。/hub 仍保留給手機版底部導覽列
    // （BottomTabBar.vue 的「功能中心」分頁）單獨使用，跟這份桌面選單資料無關。
    return desktopGroups.value
  })
}
