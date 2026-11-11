import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminProduct,
  AdminProductCategory,
  AdminProductCategoryCreate,
  AdminProductCategoryUpdate,
  AdminProductCreate,
  AdminProductQueryParams,
  AdminProductUpdate,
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

/** 商品連同規格與圖片一次送出；圖片先用檔案上傳 API 取得 id */
export const adminShopProductAPI = {
  list: (params: AdminProductQueryParams) =>
    request.get<PaginatedData<AdminProduct>>('/v1/admin/shop/products/', { params }),
  create: (data: AdminProductCreate) =>
    request.post<AdminProduct>('/v1/admin/shop/products/', data),
  update: (id: number, data: AdminProductUpdate) =>
    request.patch<AdminProduct>(`/v1/admin/shop/products/${id}`, data),
  /** 軟刪除，不可復原；暫時不販售請改用下架 */
  delete: (id: number) => request.delete<boolean>(`/v1/admin/shop/products/${id}`),
}
