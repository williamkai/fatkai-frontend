import type {
  OrderDetailRead,
  OrderFulfilmentStatus,
  OrderListRead,
  OrderStatus,
  PaymentStatus,
} from '@/features/shop/types'

/** Shop 商品分類（Admin 清單含已停用項目） */
export interface AdminProductCategory {
  id: number
  name: string
  sort_order: number
  is_active: boolean
}

export interface AdminProductCategoryCreate {
  name: string
  sort_order?: number
  is_active?: boolean
}

export interface AdminProductCategoryUpdate {
  name?: string
  sort_order?: number
  is_active?: boolean
}

/** 商品分類表單值；新增與編輯共用 */
export interface ProductCategoryFormValue {
  name: string
  sort_order: number
  is_active: boolean
}

export type AdminShippingKind = 'home_delivery' | 'store_pickup'
export type AdminStoreBrand = 'seven_eleven' | 'family_mart' | 'hi_life' | 'ok_mart'

/** 貨運方式（Admin 清單含停用、不含已刪除項目） */
export interface AdminShippingMethod {
  id: number
  name: string
  kind: AdminShippingKind
  store_brand: AdminStoreBrand | null
  fee: number
  /** 新台幣整數元；null 表示不提供滿額免運 */
  free_shipping_threshold: number | null
  sort_order: number
  is_active: boolean
}

export interface AdminShippingMethodCreate {
  name: string
  kind: AdminShippingKind
  store_brand?: AdminStoreBrand | null
  fee: number
  free_shipping_threshold?: number | null
  sort_order?: number
  is_active?: boolean
}

/** PATCH 僅品牌與免運門檻接受 null；清除時必須明確傳送 null */
export type AdminShippingMethodUpdate = Partial<AdminShippingMethodCreate>

export type ShippingMethodFormValue = Omit<AdminShippingMethod, 'id'>

export interface AdminProductVariant {
  id: number
  name: string
  /** 新台幣整數元 */
  price: number
  is_listed: boolean
  sort_order: number
}

export interface AdminProductImage {
  file_id: number
  url: string
  sort_order: number
}

/** Admin 商品完整資料；variants 含未上架、不含已刪除 */
export interface AdminProduct {
  id: number
  category_id: number
  category_name: string
  name: string
  description: string
  is_listed: boolean
  variants: AdminProductVariant[]
  images: AdminProductImage[]
  created_at: string
  updated_at: string
}

/** 規格寫入：帶 id 更新、不帶 id 新增；在清單中的位置即顯示順序 */
export interface AdminProductVariantWrite {
  id?: number
  name: string
  price: number
  is_listed: boolean
}

export interface AdminProductCreate {
  category_id: number
  name: string
  description: string
  is_listed: boolean
  variants: AdminProductVariantWrite[]
  /** 圖片的檔案 ID，順序即顯示順序，第一張為封面 */
  image_file_ids: number[]
}

/** 有送 variants／image_file_ids 時後端以送來的清單為準整批同步 */
export type AdminProductUpdate = Partial<AdminProductCreate>

export interface AdminProductQueryParams {
  page: number
  per_page: number
  category_id: number | null
  is_listed: boolean | null
}

/** 表單內的規格列；key 只供畫面識別（新列尚無 id） */
export interface ProductVariantFormRow {
  key: string
  id: number | null
  name: string
  price: number | null
  is_listed: boolean
}

export interface ProductImageFormItem {
  file_id: number
  url: string
}

export interface ProductFormValue {
  category_id: number | null
  name: string
  description: string
  is_listed: boolean
  variants: ProductVariantFormRow[]
  images: ProductImageFormItem[]
}
export interface AdminShopOrderListItem extends OrderListRead {
  user_id: number
}

export interface AdminShopOrderDetail extends OrderDetailRead {
  user_id: number
  payments: OrderPaymentRead[]
}

export interface OrderPaymentRead {
  merchant_trade_no: string
  provider_trade_no: string | null
  amount: number
  status: PaymentStatus
  needs_refund: boolean
  paid_at: string | null
  created_at: string
}

export interface AdminShopOrderQueryParams {
  page: number
  per_page: number
  status?: OrderStatus
  fulfilment_status?: OrderFulfilmentStatus
  /** 不解析訂單編號；後端接受 1–32 字元大寫英數前綴。 */
  order_number?: string
}

export interface AdminShopOrderShipData {
  tracking_number: string
}
