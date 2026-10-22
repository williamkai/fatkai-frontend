import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import { listAllPages } from './listAllPages'
import type {
  CategoryItem,
  CategoryQueryParams,
  CategorySyncItem,
  CategorySyncParams,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'

export const financeCategoryAPI = {
  list: (params?: CategoryQueryParams) => {
    return request.get<PaginatedData<CategoryItem>>('/v1/finance/categories/', {
      params: { per_page: FINANCE_LOAD_ALL_PER_PAGE, ...params },
    })
  },

  /** 載入全部：後端 per_page 上限 100，超過一頁時分頁取完（C-X03-2） */
  listAll: (params?: CategoryQueryParams) => {
    return listAllPages<CategoryItem, CategoryQueryParams>(financeCategoryAPI.list, params)
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動的自訂分類（含已刪除） */
  sync: (params?: CategorySyncParams) => {
    return request.get<PaginatedData<CategorySyncItem>>('/v1/finance/categories/sync', {
      params,
    })
  },

  /** 系統預設分類清單：只需要登入，不需要 FINANCE 模組權限，供 Local-Only 強制模式的裝置種子本機分類表 */
  listDefaults: () => {
    return request.get<CategoryItem[]>('/v1/finance/category-defaults/')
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
