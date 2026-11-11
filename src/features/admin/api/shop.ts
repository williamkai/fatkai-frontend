import request from '@/core/http/request'
import type {
  AdminProductCategory,
  AdminProductCategoryCreate,
  AdminProductCategoryUpdate,
} from '../types'

/** 回傳全部商品分類（含已停用），不分頁 */
export const adminShopCategoryAPI = {
  list: () => request.get<AdminProductCategory[]>('/v1/admin/shop/categories/'),
  create: (data: AdminProductCategoryCreate) =>
    request.post<AdminProductCategory>('/v1/admin/shop/categories/', data),
  update: (id: number, data: AdminProductCategoryUpdate) =>
    request.patch<AdminProductCategory>(`/v1/admin/shop/categories/${id}`, data),
  /** 仍有商品（含已刪除的商品）指向它時後端拒絕（409），請改為停用 */
  delete: (id: number) => request.delete<boolean>(`/v1/admin/shop/categories/${id}`),
}
