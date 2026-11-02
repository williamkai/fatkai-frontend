// HTTP only：無 ElMessage、無業務邏輯
import request from '@/core/http/request'
import type { ApiResponse, PaginatedData } from '@/core/types'

import type {
  MenuItem,
  MenuItemCreate,
  MenuItemFileUpload,
  MenuItemQueryParams,
  MenuItemUpdate,
} from '../types'

const BASE = '/v1/admin/restaurant/menu-items'

export const adminMenuItemAPI = {
  list: (params: MenuItemQueryParams) =>
    request.get<PaginatedData<MenuItem>>(`${BASE}/`, { params }),
  getById: (id: number) => request.get<MenuItem>(`${BASE}/${id}`),
  create: (data: MenuItemCreate) => request.post<MenuItem>(`${BASE}/`, data),
  update: (id: number, data: MenuItemUpdate) => request.patch<MenuItem>(`${BASE}/${id}`, data),
  upload: (id: number, file: File): Promise<ApiResponse<MenuItemFileUpload>> => {
    const formData = new FormData()
    formData.append('file', file)

    return request.patch<MenuItemFileUpload>(`${BASE}/${id}/image`, formData, {
      timeout: 0,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  /** 軟刪除；餐次備料量 slice 起，仍被餐次使用時回 409 */
  delete: (id: number) => request.delete<boolean>(`${BASE}/${id}`),
}
