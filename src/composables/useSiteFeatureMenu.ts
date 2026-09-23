import type { ComputedRef } from 'vue'
import { buildMenuGroups, desktopNavGroups } from '@/config/navigation/menuConfig'
import { useIsPwaStandalone } from '@/core/offline/useIsPwaStandalone'
import type { MenuItem, MenuLeafItem } from '@/config/navigation/types'

/**
 * 全站導覽選單樹：依登入狀態與模組開通過濾，供 TheHeader 與首頁 hub 共用同一份資料。
 * 分群規則定義在 `config/navigation/menuConfig.ts` 的 `desktopNavGroups`；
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

    // 桌面導覽列的各分群（紀錄／資料庫／筆記…）已能直接前往各功能，不再額外放一個連到
    // /hub 的「功能」入口——/hub 在桌面寬螢幕上本來就只顯示歡迎詞、要人「從上方導覽列選擇」
    // （見 HomeHub.vue），對桌面使用者是多餘的重複導覽。/hub 仍保留給手機版底部導覽列
    // （BottomTabBar.vue 的「功能中心」分頁）單獨使用，跟這份桌面選單資料無關。
    return buildMenuGroups(desktopNavGroups, {
      hasModule: (code) => authStore.hasModule(code),
      isPwaStandalone: isPwaStandalone.value,
    })
  })
}
