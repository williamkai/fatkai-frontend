import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import type { CheckoutAmounts, UnpurchasableVariant } from '../types'

export function unwrapShopResponse<T>(response: ApiResponse<T>): T {
  if (!response.result)
    throw new AppError({
      code: response.code || 'UNKNOWN',
      message: response.message || '商店資料更新失敗',
      status: 200,
      handled: false,
      data: response.data,
    })
  return response.data
}

export function isShopNotFound(error: unknown): boolean {
  return error instanceof AppError && (error.status === 404 || error.code === 'RES_NOT_FOUND')
}

export function shopErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof AppError)) return fallback
  if (error.status === 429 || error.code === 'RATE_LIMIT_EXCEEDED')
    return '操作過於頻繁，請稍候再試。'
  if (error.code === 'SHOP_ADDRESS_LIMIT') return '收件資料已達 20 筆上限，請先刪除一筆再新增。'
  if (error.code === 'SHOP_PAYMENT_WINDOW_CLOSED') return '已超過可付款時間，請重新下單。'
  if (error.code === 'SHOP_PAYMENT_ATTEMPTS_EXHAUSTED') return '付款次數已達上限，請重新下單。'
  return fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readUnpurchasableVariants(data: unknown): UnpurchasableVariant[] {
  if (!isRecord(data) || !Array.isArray(data.variants)) return []
  return data.variants.filter(
    (value: unknown): value is UnpurchasableVariant =>
      isRecord(value) &&
      typeof value.variant_id === 'number' &&
      (value.product_name === null || typeof value.product_name === 'string') &&
      (value.variant_name === null || typeof value.variant_name === 'string'),
  )
}

export function readCheckoutAmounts(data: unknown): CheckoutAmounts | null {
  if (!isRecord(data)) return null
  for (const key of ['subtotal', 'shipping_fee', 'total']) {
    const amount = data[key]
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) return null
  }
  return data as unknown as CheckoutAmounts
}
