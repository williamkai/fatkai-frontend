import type { ComputedRef, Ref } from 'vue'

import { SystemModuleCode } from '@/core/types'

/**
 * 目錄型 feature（動作庫／食物庫）「能不能上傳代表圖片」的共用判斷：本機優先模式一律不能
 * 上傳（本機草稿沒有真正的伺服器 id，上傳本質上需要連線打 API），且要同時開通該 feature
 * 自己的模組與 FILES 模組。抽成共用函式避免各 feature 的 useXxxLibraryPage.ts 各自複製貼上、
 * 未來調整規則時漏改其中一處。
 */
export function useCatalogUploadPermission(
  featureModule: SystemModuleCode,
  shouldUseLocalMirror: Ref<boolean> | ComputedRef<boolean>,
): ComputedRef<boolean> {
  const authStore = useAuthStore()

  return computed(
    () =>
      !shouldUseLocalMirror.value &&
      authStore.hasModule(featureModule) &&
      authStore.hasModule(SystemModuleCode.FILES),
  )
}
