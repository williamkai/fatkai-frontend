// features/_template/api/index.ts
import request from '@/utils/request'
import type { TemplateItem, TemplateQuery, ApiResponse } from '../types'

/**
 * 取得列表資料
 */
export const getTemplateList = (params?: TemplateQuery) => {
  return request.get<ApiResponse<TemplateItem[]>>('/api/v1/template', { params })
}

/**
 * 取得單一詳細資料
 */
export const getTemplateDetail = (id: string | number) => {
  return request.get<ApiResponse<TemplateItem>>(`/api/v1/template/${id}`)
}
