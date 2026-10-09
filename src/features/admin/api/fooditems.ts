import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminFoodItem,
  AdminFoodItemFileUploadItem,
  AdminFoodItemQueryParams,
  FoodImageBulkSyncResult,
  FoodImageSyncResult,
} from '../types'

/** 批量同步要掃描全部公開項目的 Fork，可能超過預設 10 秒；逾時會讓前端誤報失敗但後端其實已提交 */
const BULK_SYNC_TIMEOUT_MS = 60000

export const adminFoodItemsAPI = {
  list: (params?: AdminFoodItemQueryParams) => {
    return request.get<PaginatedData<AdminFoodItem>>('/v1/admin/food-items/', { params })
  },

  /**
   * 上傳食物項目圖片
   */
  upload: (id: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.patch<AdminFoodItemFileUploadItem>(
      `/v1/admin/food-items/${id}/image`,
      formData,
      {
        timeout: 0,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    )
  },

  /**
   * 同步 Public FoodItem 代表圖片至空白 Fork
   */
  syncForkImages: (id: number) => {
    return request.post<FoodImageSyncResult>(`/v1/admin/food-items/${id}/image/sync-forks`)
  },

  /**
   * 批量同步全部 Public FoodItem 代表圖片（檔案與外部網址）至空白 Fork；dryRun 僅預覽
   */
  bulkSyncForkImages: (dryRun: boolean) => {
    return request.post<FoodImageBulkSyncResult>('/v1/admin/food-items/image/sync-forks', null, {
      params: { dry_run: dryRun },
      timeout: BULK_SYNC_TIMEOUT_MS,
    })
  },
}
