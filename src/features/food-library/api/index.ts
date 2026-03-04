import request from '@/core/request'
import type { FoodItem, TemplateQuery, ApiResponse } from '../types'

/**
 * 取得列表資料
 */
export const getFoodLibraryList = (params?: TemplateQuery) => {
  return request.get<ApiResponse<FoodItem[]>>('/api/v1/template', { params })
}

/**
 * 取得單一詳細資料
 */
export const getFoodLibraryDetail = (id: string | number) => {
  return request.get<ApiResponse<FoodItem>>(`/api/v1/template/${id}`)
}
