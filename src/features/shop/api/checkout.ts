import request from '@/core/http/request'
import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  CheckoutPreviewCreate,
  CheckoutPreviewRead,
  OrderCreate,
  OrderDetailRead,
  OrderListQuery,
  OrderListRead,
  PaymentStartRead,
  SelectedStoreRead,
  ShippingAddressCreate,
  ShippingAddressQuery,
  ShippingAddressRead,
  ShippingAddressUpdate,
  ShippingMethodPublicRead,
  StoreBrand,
  StoreMapSessionRead,
} from '../types'

export const shopShippingMethodAPI = {
  list: (): Promise<ApiResponse<ShippingMethodPublicRead[]>> =>
    request.get<ShippingMethodPublicRead[]>('/v1/shop/shipping-methods/'),
}

export const shopShippingAddressAPI = {
  list: (params: ShippingAddressQuery): Promise<ApiResponse<ShippingAddressRead[]>> =>
    request.get<ShippingAddressRead[]>('/v1/shop/shipping-addresses/', { params }),
  create: (data: ShippingAddressCreate): Promise<ApiResponse<ShippingAddressRead>> =>
    request.post<ShippingAddressRead>('/v1/shop/shipping-addresses/', data),
  update: (id: number, data: ShippingAddressUpdate): Promise<ApiResponse<ShippingAddressRead>> =>
    request.patch<ShippingAddressRead>(`/v1/shop/shipping-addresses/${id}`, data),
  delete: (id: number): Promise<ApiResponse<boolean>> =>
    request.delete<boolean>(`/v1/shop/shipping-addresses/${id}`),
}

export const shopStoreMapAPI = {
  create: (storeBrand: StoreBrand): Promise<ApiResponse<StoreMapSessionRead>> =>
    request.post<StoreMapSessionRead>('/v1/shop/store-map/sessions', { store_brand: storeBrand }),
  get: (token: string): Promise<ApiResponse<SelectedStoreRead>> =>
    request.get<SelectedStoreRead>(`/v1/shop/store-map/sessions/${encodeURIComponent(token)}`),
}

export const shopCheckoutAPI = {
  preview: (data: CheckoutPreviewCreate): Promise<ApiResponse<CheckoutPreviewRead>> =>
    request.post<CheckoutPreviewRead>('/v1/shop/checkout/preview', data),
}

export const shopOrderAPI = {
  list: (params: OrderListQuery): Promise<ApiResponse<PaginatedData<OrderListRead>>> =>
    request.get<PaginatedData<OrderListRead>>('/v1/shop/orders/', { params }),
  create: (data: OrderCreate): Promise<ApiResponse<OrderDetailRead>> =>
    request.post<OrderDetailRead>('/v1/shop/orders/', data),
  get: (orderNumber: string): Promise<ApiResponse<OrderDetailRead>> =>
    request.get<OrderDetailRead>(`/v1/shop/orders/${encodeURIComponent(orderNumber)}`),
  cancel: (orderNumber: string): Promise<ApiResponse<OrderDetailRead>> =>
    request.post<OrderDetailRead>(`/v1/shop/orders/${encodeURIComponent(orderNumber)}/cancel`),
  startPayment: (orderNumber: string): Promise<ApiResponse<PaymentStartRead>> =>
    request.post<PaymentStartRead>(`/v1/shop/orders/${encodeURIComponent(orderNumber)}/payments`),
}
