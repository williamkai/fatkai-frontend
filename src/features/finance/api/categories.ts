import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import type {
  CategoryItem,
  CategoryQueryParams,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'

export const financeCategoryAPI = {
  list: (params?: CategoryQueryParams) => {
    return request.get<PaginatedData<CategoryItem>>('/v1/finance/categories/', {
      params: { per_page: FINANCE_LOAD_ALL_PER_PAGE, ...params },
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
