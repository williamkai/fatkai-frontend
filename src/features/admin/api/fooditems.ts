import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminFoodItem,
  AdminFoodItemFileUploadItem,
  AdminFoodItemQueryParams,
  FoodImageSyncResult,
} from '../types'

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
}
