import type { ComputedRef, Ref } from 'vue'

import type { UseCatalogImageUploadReturn } from '@/composables/useCatalogImageUpload'
import { foodItemAPI } from '../api'
import type { FoodItem } from '../types'

export type UseFoodImageUploadReturn = UseCatalogImageUploadReturn

/**
 * 一般使用者的食物代表圖片上傳：目標若是公開根項目，全站可見的圖片會直接替換（Wiki
 * 協作模式，比照 PATCH /v1/food-items/{id} 修改文字欄位）；目標若是自己的 Fork，只會
 * 換成自己上傳的新檔案，不影響公開根或其他使用者的 Fork。後端依 food_id 自動判斷，
 * 前端不需要分流，只需要依權限決定要不要顯示按鈕（見呼叫端的 canUploadImage）。
 */
export function useFoodImageUpload(
  list: Ref<FoodItem[]> | ComputedRef<FoodItem[]>,
): UseFoodImageUploadReturn {
  return useCatalogImageUpload({ list, upload: foodItemAPI.uploadImage })
}
