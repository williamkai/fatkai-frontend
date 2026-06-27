import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CategoryItem,
  CategoryQueryParams,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'

export const financeCategoryAPI = {
  // per_page=100: categories用於下拉選單，需取全部；個人使用分類數量不會超過100
  list: (params?: CategoryQueryParams) => {
    return request.get<PaginatedData<CategoryItem>>('/v1/finance/categories/', {
      params: { per_page: 100, ...params },
    })
  },

  getById: (id: number) => {
    return request.get<CategoryItem>(`/v1/finance/categories/${id}`)
  },

  create: (data: CreateCategoryData) => {
    return request.post<CategoryItem>('/v1/finance/categories/', data)
  },

  update: (id: number, data: UpdateCategoryData) => {
    return request.patch<CategoryItem>(`/v1/finance/categories/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/finance/categories/${id}`)
  },
}
