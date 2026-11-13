export type ShippingKind = 'home_delivery' | 'store_pickup'
export type StoreBrand = 'seven_eleven' | 'family_mart' | 'hi_life' | 'ok_mart'

export interface ShippingMethodPublicRead {
  id: number
  name: string
  kind: ShippingKind
  store_brand: StoreBrand | null
  fee: number
  free_shipping_threshold: number | null
}

export interface SelectedStoreRead {
  store_brand: StoreBrand
  store_id: string
  store_name: string
  store_address: string
}

export interface ShippingAddressFields {
  recipient_name: string
  recipient_phone: string
  postal_code: string | null
  city: string | null
  district: string | null
  address_line: string | null
  store_brand: StoreBrand | null
  store_id: string | null
  store_name: string | null
  store_address: string | null
  is_default: boolean
}

export interface ShippingAddressRead extends ShippingAddressFields {
  id: number
  kind: ShippingKind
}

export interface ShippingAddressCreate extends ShippingAddressFields {
  kind: ShippingKind
}

export type ShippingAddressUpdate = Partial<ShippingAddressFields>
export interface ShippingAddressQuery {
  kind: ShippingKind
  store_brand?: StoreBrand
}

export interface StoreMapSessionRead {
  token: string
  action_url: string
  fields: Record<string, string>
}

export interface CheckoutItem {
  variant_id: number
  quantity: number
}

export interface CheckoutPreviewLine {
  product_id: number
  product_name: string
  variant_id: number
  variant_name: string
  unit_price: number
  quantity: number
  line_total: number
  cover_image_url: string | null
}

export interface CheckoutPreviewRead {
  lines: CheckoutPreviewLine[]
  subtotal: number
  shipping_fee: number | null
  total: number | null
}

export interface CheckoutPreviewCreate {
  items: CheckoutItem[]
  shipping_method_id?: number | null
}

export interface OrderCreate {
  items: CheckoutItem[]
  shipping_method_id: number
  shipping_address_id: number
  expected_total: number
  buyer_note?: string | null
}

export type OrderStatus = 'pending_payment' | 'paid' | 'cancelled' | 'expired'
export type OrderFulfilmentStatus = 'unfulfilled' | 'shipped' | 'completed'
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'superseded'

/** Hand-written mirror of the signed ECPay fields; preserve every value as returned. */
export interface PaymentFormFields {
  MerchantID: string
  MerchantTradeNo: string
  MerchantTradeDate: string
  PaymentType: 'aio'
  TotalAmount: number
  TradeDesc: string
  ItemName: string
  ReturnURL: string
  OrderResultURL: string
  ChoosePayment: 'Credit'
  EncryptType: 1
  CheckMacValue: string
}

export interface PaymentStartRead {
  action_url: string
  fields: PaymentFormFields
}

export interface OrderListQuery {
  page: number
  per_page: number
  status?: OrderStatus
}

export interface OrderListRead {
  order_number: string
  status: OrderStatus
  fulfilment_status: OrderFulfilmentStatus
  total: number
  created_at: string
  payment_deadline: string
  item_count: number
  summary: string
}

export interface OrderLineRead {
  id: number
  variant_id: number
  product_name: string
  variant_name: string
  unit_price: number
  quantity: number
  line_total: number
}

export interface OrderDetailRead {
  order_number: string
  status: OrderStatus
  fulfilment_status: OrderFulfilmentStatus
  subtotal: number
  shipping_fee: number
  total: number
  created_at: string
  payment_deadline: string
  can_start_payment: boolean
  latest_payment_status: PaymentStatus | null
  buyer_note: string | null
  shipping_method_name: string
  shipping_kind: ShippingKind
  recipient_name: string
  recipient_phone: string
  postal_code: string | null
  city: string | null
  district: string | null
  address_line: string | null
  store_brand: StoreBrand | null
  store_id: string | null
  store_name: string | null
  store_address: string | null
  tracking_number: string | null
  shipped_at: string | null
  lines: OrderLineRead[]
}

export interface UnpurchasableVariant {
  variant_id: number
  product_name: string | null
  variant_name: string | null
}

export interface CheckoutAmounts {
  subtotal: number
  shipping_fee: number
  total: number
}

export interface ShopCheckoutDraft {
  shippingMethodId: number | null
  buyerNote: string
}
