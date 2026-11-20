import request from '@/core/http/request'
import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  AdminProduct,
  AdminProductCategory,
  AdminProductCategoryCreate,
  AdminProductCategoryUpdate,
  AdminProductCreate,
  AdminProductQueryParams,
  AdminProductUpdate,
  AdminShippingMethod,
  AdminShippingMethodCreate,
  AdminShippingMethodUpdate,
  AdminShopOrderDetail,
  AdminShopOrderListItem,
  AdminShopOrderQueryParams,
  AdminShopOrderShipData,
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

/** 全部未刪除的貨運方式（含停用），後端排序、不分頁 */
export const adminShopShippingMethodAPI = {
  list: () => request.get<AdminShippingMethod[]>('/v1/admin/shop/shipping-methods/'),
  create: (data: AdminShippingMethodCreate) =>
    request.post<AdminShippingMethod>('/v1/admin/shop/shipping-methods/', data),
  update: (id: number, data: AdminShippingMethodUpdate) =>
    request.patch<AdminShippingMethod>(`/v1/admin/shop/shipping-methods/${id}`, data),
  /** 軟刪除，過往訂單不受影響 */
  delete: (id: number) => request.delete<boolean>(`/v1/admin/shop/shipping-methods/${id}`),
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

export const adminShopOrderAPI = {
  list: (
    params: AdminShopOrderQueryParams,
  ): Promise<ApiResponse<PaginatedData<AdminShopOrderListItem>>> =>
    request.get<PaginatedData<AdminShopOrderListItem>>('/v1/admin/shop/orders/', { params }),
  get: (orderNumber: string): Promise<ApiResponse<AdminShopOrderDetail>> =>
    request.get<AdminShopOrderDetail>(`/v1/admin/shop/orders/${encodeURIComponent(orderNumber)}`),
  ship: (
    orderNumber: string,
    data: AdminShopOrderShipData,
  ): Promise<ApiResponse<AdminShopOrderDetail>> =>
    request.post<AdminShopOrderDetail>(
      `/v1/admin/shop/orders/${encodeURIComponent(orderNumber)}/ship`,
      data,
    ),
  complete: (orderNumber: string): Promise<ApiResponse<AdminShopOrderDetail>> =>
    request.post<AdminShopOrderDetail>(
      `/v1/admin/shop/orders/${encodeURIComponent(orderNumber)}/complete`,
    ),
}
