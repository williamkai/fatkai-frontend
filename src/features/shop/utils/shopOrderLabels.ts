import type { OrderFulfilmentStatus, OrderStatus, PaymentStatus, StoreBrand } from '../types'

export const shopPaymentStatusLabels: Record<PaymentStatus, string> = {
  pending: '待付款',
  succeeded: '成功',
  failed: '失敗',
  superseded: '已取代',
}

export const shopOrderStatusLabels: Record<OrderStatus, string> = {
  pending_payment: '待付款',
  paid: '已付款',
  cancelled: '已取消',
  expired: '已過期',
}

export const shopFulfilmentLabels: Record<OrderFulfilmentStatus, string> = {
  unfulfilled: '未出貨',
  shipped: '已出貨',
  completed: '已完成',
}

export const shopStoreBrandLabels: Record<StoreBrand, string> = {
  seven_eleven: '7-ELEVEN',
  family_mart: '全家',
  hi_life: '萊爾富',
  ok_mart: 'OK 超商',
}

/** 已取消／已過期的訂單不顯示履約標籤。 */
export function shouldShowShopFulfilment(status: OrderStatus): boolean {
  return status !== 'cancelled' && status !== 'expired'
}
