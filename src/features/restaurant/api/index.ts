// HTTP only：無 ElMessage、無業務邏輯
import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'

import type { MenuItem, MenuItemCreate, MenuItemQueryParams, MenuItemUpdate } from '../types'

const BASE = '/v1/admin/restaurant/menu-items'

export const adminMenuItemAPI = {
  list: (params: MenuItemQueryParams) =>
    request.get<PaginatedData<MenuItem>>(`${BASE}/`, { params }),
  getById: (id: number) => request.get<MenuItem>(`${BASE}/${id}`),
  create: (data: MenuItemCreate) => request.post<MenuItem>(`${BASE}/`, data),
  update: (id: number, data: MenuItemUpdate) => request.patch<MenuItem>(`${BASE}/${id}`, data),
  /** 軟刪除；餐次備料量 slice 起，仍被餐次使用時回 409 */
  delete: (id: number) => request.delete<boolean>(`${BASE}/${id}`),
}
