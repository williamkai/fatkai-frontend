import request from '@/core/http/request'
import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  ProductCategoryRead,
  ProductPublicListRead,
  ProductPublicRead,
  ProductPublicSearchParams,
  ProductVariantCartRead,
} from '../types'

export * from './checkout'

export const shopCategoryAPI = {
  list: (): Promise<ApiResponse<ProductCategoryRead[]>> =>
    request.get<ProductCategoryRead[]>('/v1/shop/categories/'),
}

export const shopProductAPI = {
  list: (
    params: ProductPublicSearchParams,
  ): Promise<ApiResponse<PaginatedData<ProductPublicListRead>>> =>
    request.get<PaginatedData<ProductPublicListRead>>('/v1/shop/products/', { params }),
  getById: (id: number): Promise<ApiResponse<ProductPublicRead>> =>
    request.get<ProductPublicRead>(`/v1/shop/products/${id}`),
  getVariants: (variantIds: number[]): Promise<ApiResponse<ProductVariantCartRead[]>> =>
    request.get<ProductVariantCartRead[]>('/v1/shop/products/variants', {
      params: { variant_ids: variantIds },
      paramsSerializer: { indexes: null },
    }),
}
