import type { ComputedRef } from 'vue'

import type { SystemModuleCode } from '@/core/types'

export interface CatalogCreatedItem {
  id: number
  /** 私人 fork 指向的公開根項目；公開根項目本身為 null */
  parent_id: number | null
}

export interface UseCatalogCreateImageAttachOptions {
  moduleCode: SystemModuleCode
  /** 這次新增是否會建立本機草稿（本機優先模式）；本機草稿沒有伺服器 id，不能綁圖片 */
  isLocalCreate: () => boolean
  /** 各 feature 的上傳函式（useFoodImageUpload／useExerciseImageUpload 的 uploadImage） */
  uploadImage: (id: number, file: File) => Promise<string | null>
  /** 上傳成功後重抓清單，讓畫面拿到後端同步到 fork 上的圖片 */
  refresh: () => Promise<void>
}

export interface UseCatalogCreateImageAttachReturn {
  /** 新增表單能不能一併選代表圖片：要有上傳權限，且這次新增會走線上建立 */
  canAttachImageOnCreate: ComputedRef<boolean>
  /** 建立成功後綁定代表圖片；呼叫端需先確認 canAttachImageOnCreate */
  attachImageToCreated: (created: CatalogCreatedItem, file: File) => Promise<void>
}

/**
 * 目錄型項目（食物／動作）「新增時一併附代表圖片」的共用流程，食物庫／動作庫管理頁與飲食紀錄／
 * 健身紀錄的「自訂新增」入口共用。
 *
 * 建立回傳的是使用者自己的私人 fork（後端「建立即分支」），圖片一律上傳到它指向的公開根項目，
 * 讓新增的圖片直接貢獻到公開庫；後端會在同一筆交易把圖片同步給還沒有圖的 fork，所以自己的
 * fork 也會有圖。注意名稱撞到既有公開項目時，根項目是別人既有的那筆，會直接替換它的共享圖片。
 * 建立與上傳是兩次請求：上傳失敗時項目仍保留，可之後在卡片上重新上傳。
 */
export function useCatalogCreateImageAttach(
  options: UseCatalogCreateImageAttachOptions,
): UseCatalogCreateImageAttachReturn {
  const hasUploadModulePermission = useCatalogUploadPermission(options.moduleCode)
  const canAttachImageOnCreate = computed(
    () => hasUploadModulePermission.value && !options.isLocalCreate(),
  )

  const attachImageToCreated = async (created: CatalogCreatedItem, file: File): Promise<void> => {
    const url = await options.uploadImage(created.parent_id ?? created.id, file)
    // 樂觀更新是用根項目 id 找清單，清單顯示的是 fork，對不上；重抓一次拿到同步後的圖片
    if (url) await options.refresh()
  }

  return { canAttachImageOnCreate, attachImageToCreated }
}
