import request from '@/core/http/request'
import type { CategoryItem, CategoryQueryParams, CreateCategoryData, UpdateCategoryData } from '../types'

export const financeCategoryAPI = {
  list: (params?: CategoryQueryParams) => {
    return request.get<CategoryItem[]>('/v1/finance/categories/', { params })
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
