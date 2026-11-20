export interface ProductCategoryRead {
  id: number
  name: string
  sort_order: number
  is_active: boolean
}

export interface ProductPublicSearchParams {
  category_id?: number
  page: number
  per_page: number
}

export interface ProductPublicListRead {
  id: number
  category_id: number
  category_name: string
  name: string
  description: string
  variants: ProductVariantRead[]
  cover_image_url: string | null
  /** 新台幣整數元；只計算上架中的規格。 */
  min_price: number
  has_multiple_prices: boolean
}

export interface ProductVariantRead {
  id: number
  name: string
  price: number
  is_listed: boolean
  sort_order: number
}

export interface ProductImageRead {
  file_id: number
  url: string
  sort_order: number
}

export interface ProductPublicRead {
  id: number
  category_id: number
  category_name: string
  name: string
  description: string
  variants: ProductVariantRead[]
  images: ProductImageRead[]
}

export interface ProductVariantCartRead {
  id: number
  name: string
  price: number
  product_id: number
  product_name: string
  cover_image_url: string | null
  is_purchasable: boolean
}

export interface ShopCartItem {
  variantId: number
  quantity: number
}

export interface ShopCartRow extends ShopCartItem {
  variant: ProductVariantCartRead | null
  status: 'pending' | 'available' | 'unavailable'
}

export type ShopViewMode = 'card' | 'list'

export * from './checkout'
