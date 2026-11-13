import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  ProductCategoryRead,
  ProductPublicListRead,
  ProductPublicRead,
  ProductVariantCartRead,
  CheckoutPreviewRead,
  OrderDetailRead,
  PaymentStartRead,
  OrderListRead,
  SelectedStoreRead,
  ShippingAddressRead,
  ShippingMethodPublicRead,
  StoreMapSessionRead,
} from '../types'

export function createShippingMethod(
  overrides: Partial<ShippingMethodPublicRead> = {},
): ShippingMethodPublicRead {
  return {
    id: 1,
    name: '宅配',
    kind: 'home_delivery',
    store_brand: null,
    fee: 60,
    free_shipping_threshold: 2000,
    ...overrides,
  }
}

export function createSelectedStore(overrides: Partial<SelectedStoreRead> = {}): SelectedStoreRead {
  return {
    store_brand: 'seven_eleven',
    store_id: '123456',
    store_name: '台北門市',
    store_address: '台北市中正區測試路 1 號',
    ...overrides,
  }
}

export function createShippingAddress(
  overrides: Partial<ShippingAddressRead> = {},
): ShippingAddressRead {
  return {
    id: 2,
    kind: 'home_delivery',
    recipient_name: '王小明',
    recipient_phone: '0912345678',
    postal_code: '100',
    city: '台北市',
    district: '中正區',
    address_line: '測試路 1 號',
    store_brand: null,
    store_id: null,
    store_name: null,
    store_address: null,
    is_default: true,
    ...overrides,
  }
}

export function createCheckoutPreview(
  overrides: Partial<CheckoutPreviewRead> = {},
): CheckoutPreviewRead {
  return {
    lines: [
      {
        product_id: 5,
        product_name: '棒球帽',
        variant_id: 10,
        variant_name: '藍色',
        unit_price: 1390,
        quantity: 1,
        line_total: 1390,
        cover_image_url: null,
      },
    ],
    subtotal: 1390,
    shipping_fee: 60,
    total: 1450,
    ...overrides,
  }
}

export function createOrder(overrides: Partial<OrderDetailRead> = {}): OrderDetailRead {
  return {
    order_number: 'SH202611122345ABCD',
    status: 'pending_payment',
    fulfilment_status: 'unfulfilled',
    subtotal: 1390,
    shipping_fee: 60,
    total: 1450,
    created_at: '2026-11-12T02:00:00Z',
    payment_deadline: '2026-11-13T02:00:00Z',
    can_start_payment: true,
    latest_payment_status: null,
    buyer_note: null,
    shipping_method_name: '宅配',
    shipping_kind: 'home_delivery',
    recipient_name: '王小明',
    recipient_phone: '0912345678',
    postal_code: '100',
    city: '台北市',
    district: '中正區',
    address_line: '測試路 1 號',
    store_brand: null,
    store_id: null,
    store_name: null,
    store_address: null,
    tracking_number: null,
    shipped_at: null,
    lines: [
      {
        id: 1,
        variant_id: 10,
        product_name: '棒球帽',
        variant_name: '藍色',
        unit_price: 1390,
        quantity: 1,
        line_total: 1390,
      },
    ],
    ...overrides,
  }
}

export function createStoreMapSession(): StoreMapSessionRead {
  return {
    token: '23456789abcdefghABCD',
    action_url: 'https://logistics-stage.ecpay.com.tw/Express/map',
    fields: {
      MerchantID: '2000933',
      MerchantTradeNo: '23456789abcdefghABCD',
      LogisticsType: 'CVS',
      LogisticsSubType: 'UNIMARTC2C',
      IsCollection: 'N',
      ServerReplyURL: 'https://api.example.com/v1/shop/store-map/callback',
      ExtraData: '23456789abcdefghABCD',
    },
  }
}

export function createPayment(): PaymentStartRead {
  return {
    action_url: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
    fields: {
      MerchantID: '2000132',
      MerchantTradeNo: 'SH202611122345ABCD01',
      MerchantTradeDate: '2026/11/12 10:00:00',
      PaymentType: 'aio',
      TotalAmount: 1450,
      TradeDesc: ' 訂單 & + % 說明 ',
      ItemName: '訂單 SH202611122345ABCD',
      ReturnURL: 'https://api.example.com/v1/shop/payments/notify',
      OrderResultURL: 'https://api.example.com/v1/shop/payments/result',
      ChoosePayment: 'Credit',
      EncryptType: 1,
      CheckMacValue: 'A'.repeat(64),
    },
  }
}

export function createOrderListItem(overrides: Partial<OrderListRead> = {}): OrderListRead {
  return {
    order_number: 'SH202611122345ABCD',
    status: 'pending_payment',
    fulfilment_status: 'unfulfilled',
    total: 1450,
    created_at: '2026-11-12T02:00:00Z',
    payment_deadline: '2026-11-13T02:00:00Z',
    item_count: 1,
    summary: '棒球帽',
    ...overrides,
  }
}

export function createOrderPage(
  items: OrderListRead[] = [],
  overrides: Partial<PaginatedData<OrderListRead>> = {},
): ApiResponse<PaginatedData<OrderListRead>> {
  return createResponse({
    items,
    total: items.length,
    page: 1,
    per_page: 20,
    total_pages: 1,
    ...overrides,
  })
}

export function createCategory(overrides: Partial<ProductCategoryRead> = {}): ProductCategoryRead {
  return { id: 3, name: '配件', sort_order: 0, is_active: true, ...overrides }
}

export function createProductListItem(
  overrides: Partial<ProductPublicListRead> = {},
): ProductPublicListRead {
  return {
    id: 5,
    category_id: 3,
    category_name: '配件',
    name: '棒球帽',
    description: '純棉材質\n手洗晾乾',
    variants: createProduct().variants,
    cover_image_url: '/v1/files/public/cap.png',
    min_price: 1390,
    has_multiple_prices: true,
    ...overrides,
  }
}

export function createProduct(overrides: Partial<ProductPublicRead> = {}): ProductPublicRead {
  return {
    id: 5,
    category_id: 3,
    category_name: '配件',
    name: '棒球帽',
    description: '純棉材質\n手洗晾乾',
    variants: [
      { id: 10, name: '藍色', price: 1390, is_listed: true, sort_order: 0 },
      { id: 11, name: '紅色', price: 1490, is_listed: true, sort_order: 1 },
    ],
    images: [
      { file_id: 7, url: '/v1/files/public/cover.png', sort_order: 0 },
      { file_id: 8, url: 'https://example.com/second.png', sort_order: 1 },
    ],
    ...overrides,
  }
}

export function createResponse<T>(data: T): ApiResponse<T> {
  return { result: true, data }
}

export function createCartVariant(
  overrides: Partial<ProductVariantCartRead> = {},
): ProductVariantCartRead {
  return {
    id: 10,
    name: '藍色',
    price: 1390,
    product_id: 5,
    product_name: '棒球帽',
    cover_image_url: '/v1/files/public/cap.png',
    is_purchasable: true,
    ...overrides,
  }
}

export function createProductPage(
  items: ProductPublicListRead[] = [],
): ApiResponse<PaginatedData<ProductPublicListRead>> {
  return createResponse({ items, total: items.length, page: 1, per_page: 12, total_pages: 1 })
}

export function createDeferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
} {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise): void => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}
