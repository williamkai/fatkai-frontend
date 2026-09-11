import type { ComputedRef } from 'vue'

import { SystemModuleCode } from '@/core/types'

/**
 * 目錄型 feature（動作庫／食物庫）「模組層級能不能上傳代表圖片」的共用判斷：要同時開通該
 * feature 自己的模組與 FILES 模組。抽成共用函式避免各 feature 的 useXxxLibraryPage.ts 各自
 * 複製貼上、未來調整規則時漏改其中一處。
 *
 * 不含「本機優先模式下這一筆能不能上傳」的判斷——那要看這筆本機鏡像記錄有沒有真正的
 * 伺服器 id（本機新建、尚未推送的草稿沒有，上傳本質上需要連線打 API；但已同步過的項目即使
 * 目前整頁在讀本機鏡像，一樣有真正的伺服器 id，可以上傳），是逐筆判斷，交給各自的
 * useXxxLibraryPage.ts 的 canUploadImage 疊加。
 */
export function useCatalogUploadPermission(featureModule: SystemModuleCode): ComputedRef<boolean> {
  const authStore = useAuthStore()

  return computed(
    () => authStore.hasModule(featureModule) && authStore.hasModule(SystemModuleCode.FILES),
  )
}
