import type { ComputedRef } from 'vue'

import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import type { SystemModuleCode } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import type { CatalogOnlineFirstResult } from '@/offline/mirror/createCatalogOfflineStack'

/** 建立後綁圖片只需要這幾個鏡像欄位 */
export interface CatalogLocalFirstRecord {
  clientUuid: string
  serverId: number | null
  parentId: number | null
}

export interface UseCatalogLocalFirstCreateOptions<TRecord, TInput> {
  moduleCode: SystemModuleCode
  /** 畫面上的名稱，如「食物」「動作」，組提示文字用 */
  itemLabel: string
  createOffline: (input: TInput) => Promise<TRecord>
  createOnlineFirst: (input: TInput) => Promise<CatalogOnlineFirstResult<TRecord>>
  /** 各 feature 的上傳函式（useFoodImageUpload／useExerciseImageUpload 的 uploadImage） */
  uploadImage: (id: number, file: File) => Promise<string | null>
  updateImageUrl: (clientUuid: string, url: string) => Promise<unknown>
}

export interface UseCatalogLocalFirstCreateReturn<TInput> {
  /** 本機優先模式下這次新增會先打 API：模組為 synced、瀏覽器在線、伺服器沒有被標成不可用 */
  canCreateOnline: ComputedRef<boolean>
  /** 回傳 true 表示已建立（伺服器或本機草稿），呼叫端可關閉對話框並重整本機清單；
   *  false 表示伺服器拒絕，對話框應保持開啟讓使用者修正後重送 */
  createLocalFirst: (input: TInput, imageFile?: File | null) => Promise<boolean>
}

/**
 * 目錄型項目（食物／動作）在本機優先模式（讀本機鏡像）下的新增：連線正常時先打 API 建立，
 * 讓新增表單也能一併附代表圖片；連不上伺服器時降級成本機草稿，等恢復連線後由背景同步推送。
 * 跟已同步項目的編輯／刪除一致採「線上優先、成功後寫回本機鏡像」，只有真的離線才存草稿。
 *
 * 圖片不跟草稿一起存（不把 Blob 放進 Dexie）：降級時明確提示圖片未上傳，同步後可在卡片上補傳。
 * 圖片一律上傳到公開根項目（parentId ?? serverId），理由同 useCatalogCreateImageAttach。
 */
export function useCatalogLocalFirstCreate<TRecord extends CatalogLocalFirstRecord, TInput>(
  options: UseCatalogLocalFirstCreateOptions<TRecord, TInput>,
): UseCatalogLocalFirstCreateReturn<TInput> {
  const { mode } = useModuleSyncMode(options.moduleCode)
  const { isOnline } = useOnlineStatus()
  const serverAvailabilityStore = useServerAvailabilityStore()

  const canCreateOnline = computed(
    () => mode.value === 'synced' && isOnline.value && serverAvailabilityStore.isServerAvailable,
  )

  const createLocalFirst = async (input: TInput, imageFile?: File | null): Promise<boolean> => {
    if (!canCreateOnline.value) {
      await options.createOffline(input)
      ElMessage.success(`${options.itemLabel}已新增（本機儲存，未同步）`)
      return true
    }

    const result = await options.createOnlineFirst(input)
    if (result.status === 'rejected') {
      showComposableApiErrorToast(result.error, '新增失敗')
      return false
    }
    if (result.status === 'draft') {
      serverAvailabilityStore.markServerUnavailable()
      ElMessage.warning(
        imageFile
          ? `目前連不上伺服器，${options.itemLabel}已先存在本機，恢復連線後自動同步；圖片未上傳，同步後可在卡片上補傳`
          : `目前連不上伺服器，${options.itemLabel}已先存在本機，恢復連線後自動同步`,
      )
      return true
    }

    ElMessage.success(`${options.itemLabel}已新增`)
    const { record } = result
    if (imageFile && record.serverId != null) {
      // 上傳失敗由 uploadImage 自己提示；項目已建立，之後可在卡片上重新上傳
      const url = await options.uploadImage(record.parentId ?? record.serverId, imageFile)
      if (url) {
        try {
          await options.updateImageUrl(record.clientUuid, url)
        } catch (mirrorError) {
          // 項目與圖片都已在伺服器建立成功，本機鏡像更新失敗不能讓建立回報失敗（L-077）
          console.warn('[useCatalogLocalFirstCreate] 圖片已上傳，但本機鏡像更新失敗', mirrorError)
          ElMessage.warning('圖片已上傳，但本機資料尚未更新，同步後會顯示')
        }
      }
    }
    return true
  }

  return { canCreateOnline, createLocalFirst }
}
